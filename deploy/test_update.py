import tempfile
import subprocess
import update
import unittest
from pathlib import Path

from unittest.mock import patch

from update import describe_image, publish


class FrontendDeployment(unittest.TestCase):
    @patch("update.docker")
    def test_log_identifies_the_exact_image(self, docker):
        docker.return_value = '{"org.opencontainers.image.version":"1.2.4","org.opencontainers.image.revision":"1af540c6ef"}'
        image = "sha256:1234567890abcdef"
        self.assertEqual(describe_image(image), "Frontend v1.2.4 · commit 1af540c6 · image 1234567890ab")
        docker.assert_called_once_with("image", "inspect", "--format", "{{json .Config.Labels}}", image)
        docker.return_value = "null"
        self.assertEqual(describe_image(image), "Frontend version inconnue · image 1234567890ab")

    def test_published_build_preserves_operator_settings(self):
        site = Path("dist/acrho-challenge-angular/browser")
        with tempfile.TemporaryDirectory() as directory:
            front = Path(directory)
            publish(site, front)
            for name in ("index.html", "ngsw.json", "maintenance.html", "maintenance.json"):
                self.assertEqual((front / name).read_bytes(), (site / name).read_bytes())
            config = front / "maintenance.json"
            config.write_text('{"enabled":false}')
            publish(site, front)
            self.assertEqual(config.read_text(), '{"enabled":false}')

    def test_invalid_build_leaves_the_site_untouched(self):
        with tempfile.TemporaryDirectory() as directory:
            front = Path(directory) / "front"
            front.mkdir()
            (front / "index.html").write_text("previous")
            with self.assertRaises(ValueError):
                publish(Path(directory) / "missing", front)
            self.assertEqual((front / "index.html").read_text(), "previous")


    def test_rollback_restores_both_parts_without_changing_marker(self):
        old = "sha256:" + "a" * 64
        new = "sha256:" + "b" * 64
        with tempfile.TemporaryDirectory() as directory:
            state = Path(directory)
            (state / "image").write_text(old + "-ssr")
            (state / "compose.ssr.yaml").touch()
            with patch.object(update, "ROOT", state), patch("update.describe_image"), \
                    patch("update.docker", side_effect=["", new, ""]), patch("update.event") as event, \
                    patch("update.deploy", side_effect=[RuntimeError(), None]) as deploy:
                with self.assertRaises(RuntimeError):
                    update.update(state, "latest")
                self.assertEqual([c.args[0] for c in deploy.call_args_list], [new, old])
                self.assertEqual((state / "image").read_text(), old + "-ssr")
                event.assert_called_with("rollback", "restored")

    def test_pull_failure_is_reported(self):
        with tempfile.TemporaryDirectory() as directory, patch("update.event") as event, \
                patch("update.docker", side_effect=subprocess.CalledProcessError(1, "pull")):
            with self.assertRaises(subprocess.CalledProcessError):
                update.update(Path(directory), "latest")
            event.assert_called_with("pull", "failed")

    def test_quarantined_image_does_not_restart_ssr(self):
        with tempfile.TemporaryDirectory() as directory:
            state = Path(directory)
            (state / "compose.ssr.yaml").touch()
            (state / "failed").write_text("bad-ssr")
            with patch.object(update, "ROOT", state), patch("update.describe_image"), \
                    patch("update.docker", side_effect=["", "bad"]), patch("update.deploy") as deploy:
                update.update(state, "latest")
                deploy.assert_not_called()

    def test_failed_rollback_never_reports_restored(self):
        with tempfile.TemporaryDirectory() as directory:
            state = Path(directory)
            (state / "image").write_text("sha256:" + "a" * 64)
            with patch.object(update, "ROOT", state), patch("update.describe_image"), \
                    patch("update.docker", side_effect=["", "new", ""]), patch("update.event") as event, \
                    patch("update.deploy", side_effect=RuntimeError()):
                with self.assertRaises(RuntimeError):
                    update.update(state, "latest")
                event.assert_called_with("rollback", "started")
                self.assertFalse((state / "failed").exists())


if __name__ == "__main__":
    unittest.main()
