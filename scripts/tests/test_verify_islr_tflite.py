import sys
import unittest
from pathlib import Path
from types import SimpleNamespace

import numpy as np

SCRIPTS = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(SCRIPTS))
from verify_islr_tflite import Runner, has_hand, landmarks


class IslrContractTest(unittest.TestCase):
    def test_camera_offsets_missing_hand_and_iris(self):
        def group(count, start):
            points = [SimpleNamespace(x=i + start, y=0, z=-1) for i in range(count)]
            return SimpleNamespace(landmark=points)

        result = SimpleNamespace(face_landmarks=group(478, 0), left_hand_landmarks=None,
                                 pose_landmarks=group(33, 489), right_hand_landmarks=group(21, 522))
        frame = landmarks(result)
        self.assertEqual(frame.shape, (543, 3))
        self.assertEqual(frame.dtype, np.float32)
        np.testing.assert_array_equal(frame[:468, 0], np.arange(468))
        self.assertTrue(np.isnan(frame[468:489]).all())
        np.testing.assert_array_equal(frame[489:, 0], np.arange(489, 543))
        self.assertTrue(has_hand(frame))
        result.right_hand_landmarks = None
        self.assertFalse(has_hand(landmarks(result)))

    def test_builtin_model_resizes_and_responds_to_face(self):
        runner = Runner(SCRIPTS.parent / "assets/models/islr_model.tflite")
        for length in (30, 13, 30):
            clip = np.random.default_rng(7).random((length, 543, 3), dtype=np.float32)
            full, _ = runner.predict(clip)
            self.assertEqual(full.shape, (250,))
            self.assertAlmostEqual(float(full.sum()), 1.0, places=5)
            clip[:, :468] = 0
            zeros, _ = runner.predict(clip)
            self.assertGreater(float(np.max(np.abs(full - zeros))), 1e-4)
            clip[:, :468] = np.nan
            missing, _ = runner.predict(clip)
            np.testing.assert_array_equal(zeros, missing)


if __name__ == "__main__":
    unittest.main()
