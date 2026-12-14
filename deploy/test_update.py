import tempfile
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


if __name__ == "__main__":
    unittest.main()
