# Exam Hall CBT

A no-dependency browser practice exam for Chemistry and Mathematics.

## Run it

Open `index.html` in a browser and choose `questions.csv` with **Load / replace CSV**. Alternatively, serve this folder from a local web server; the app will load `questions.csv` automatically. The browser needs internet access to open YouTube video resources.

Each attempt randomly selects 40 Chemistry and 40 Mathematics questions, shuffles their order, and starts an 80-minute timer. Submit to see the score and review missed questions.

## Update the question bank

Edit `questions.csv` in a spreadsheet or text editor, then load the updated file in the app. Keep the header row and use a unique `id` for each question. Add commas and quotation marks using standard CSV quoting.

Required columns:

| Column | Values |
| --- | --- |
| `id` | Unique question identifier |
| `subject` | `Chemistry` or `Mathematics` |
| `topic` | Topic label shown with the question |
| `type` | `objective` or `theory` |
| `question` | Question text |
| `option_a`–`option_d` | Four choices for objective questions; leave blank for theory |
| `answer` | Correct option letter (`A`–`D`) for objective; accepted short answer for theory |
| `explanation` | Shown when the answer is missed |
| `video_url` | Optional HTTPS video URL; YouTube links are embedded in review. If blank, the app offers a YouTube search for that question |

For theory answers, separate accepted alternatives with `|` (for example, `12|twelve`). Theory marking matches a concise answer against those alternatives.
