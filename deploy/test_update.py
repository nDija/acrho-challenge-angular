import tempfile
import unittest
from pathlib import Path

from update import publish


class FrontendDeployment(unittest.TestCase):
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
