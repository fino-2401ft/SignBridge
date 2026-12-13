import sys
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_avatar_250 import resting_elbow


class ElbowFallbackTest(unittest.TestCase):
    def test_long_gap_eases_to_rest_and_returns_to_observation(self):
        observed = np.full((35, 2), np.nan)
        observed[0] = observed[-1] = (0.8, -0.1)
        rest = np.tile((0.62, 0.65), (35, 1))
        filled = resting_elbow(observed, rest)
        np.testing.assert_allclose(filled[[0, -1]], observed[[0, -1]])
        np.testing.assert_allclose(filled[17], rest[17], atol=0.03)
        self.assertLess(np.linalg.norm(np.diff(filled, axis=0), axis=1).max(), 0.2)

    def test_all_missing_uses_moving_rest_pose(self):
        rest = np.array([[0.6, 0.5], [0.61, 0.49]])
        np.testing.assert_allclose(resting_elbow(np.full_like(rest, np.nan), rest), rest)


if __name__ == '__main__':
    unittest.main()
