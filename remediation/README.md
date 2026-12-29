# Offline remediation review

Open index.html directly in Chrome or Firefox. Import SARIF 2.1, Trivy JSON or npm audit v2 JSON files, then select a component or filter by status. Source snippets and proposed fixes appear only when present in the report. Severity labels are normalized for display. This viewer does not run scans or change code.

Save review exports decision keys, status and notes. To resume, open the same unmodified report files and choose Restore review. Treat notes as sensitive. The viewer has no network connection or integration with the CLI.

Run `node --test remediation/report.test.js` to test the parsers.
