"""Small deterministic CPU workload for the Tachyon CLI compatibility test."""

from time import perf_counter


def hot_function() -> int:
    """Keep a Python stack active long enough for a short sampling capture."""

    deadline = perf_counter() + 1.2
    value = 0
    while perf_counter() < deadline:
        value = (value * 33 + 17) % 1_000_003
    return value


def main() -> None:
    result = hot_function()
    if result < 0:
        raise RuntimeError("Unreachable workload guard")


if __name__ == "__main__":
    main()
