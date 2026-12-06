# Physics Exam Hall

A no-dependency browser-based Physics practice exam for WAEC- and JAMB-style revision.

## Run it

Open `index.html` in a browser and choose `question.csv` with **Load / replace CSV**, or serve this folder from a local web server so the app loads the bank automatically.

Each attempt contains 60 shuffled questions (40 objective and 20 theory) selected from a bank of 2,560 questions, with a 40-minute timer. The question topics are Sound waves, AC circuits, Motion, Gravitational field, Electric field, Magnetic field, and Projectiles. Submit to see your score and review explanations for missed questions. Explanations are included in the CSV and work offline; live AI-generated responses require an external AI service and credentials, which this static app does not configure.

## Update the question bank

Edit `question.csv` in a spreadsheet or text editor, then load the updated file. Keep the header row and use a unique `id` for each question. Add commas and quotation marks using standard CSV quoting.

| Column | Values |
| --- | --- |
| `id` | Unique question identifier |
| `subject` | `Physics` |
| `topic` | Physics topic shown with the question |
| `type` | `objective` or `theory` |
| `question` | Question text |
| `option_a`–`option_d` | Four choices for objective questions; blank for theory |
| `answer` | Correct option letter (`A`–`D`) for objective; required marking keywords for theory |
| `explanation` | Worked explanation shown for missed answers |
| `video_url` | Optional HTTPS video URL |

For theory answers, separate required marking keywords with `;`. Separate acceptable alternative keyword sets with `|`. For example, `force;opposite direction` requires both ideas to appear in the response.
