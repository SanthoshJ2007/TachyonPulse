"""Example CPU workload that can be captured by Tachyon."""

from time import perf_counter


def calculate_checksum(duration_seconds: float = 1.2) -> int:
    """Run a small CPU-bound loop for a predictable profiling window."""

    deadline = perf_counter() + duration_seconds
    checksum = 0
    while perf_counter() < deadline:
        checksum = (checksum * 33 + 17) % 1_000_003
    return checksum


def main() -> None:
    checksum = calculate_checksum()
    print(f"Workload completed: checksum={checksum}")


if __name__ == "__main__":
    main()
