# Zero Data Entry regression set (20 files with right answers)
For the store thread: run this set in CI on every ZDE change and refuse the release if any rule in expected.json fails.
- Files are made-up. `make.py` rebuilds them (python-docx, Pillow, LibreOffice for the PDFs).
- `expected.json`: per file the kind, the field values that must be read, and the findings. A finding without `carried` is a root error and must be reported with its stated and correct value; `carried: true` follows from a root error and is optional to report. No other finding is allowed.
- Never "matches" while a finding exists or while a field a check needs was not read. A printed field reported as "not in the file" fails. An honest "couldn't read, please confirm" passes.
- This set is open to the makers. It is not the gate: the gate is a separate hidden set of 50 files that changes after every failure.
