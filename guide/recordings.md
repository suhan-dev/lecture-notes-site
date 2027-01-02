# Recordings of a class

Use one to settle what the paper leaves open: what was said and not written, the order, where the class stopped, announcements. The notes are not a transcript. Recordings and transcripts stay in `courses/<term>/<id>/sources/recordings/`: never on the site, never in git. Recording a class needs the teacher's consent; if the person is unsure, tell them to ask.

Scripts in `engine/tools/recordings/`, on the person's own computer (a cloud machine cannot reach YouTube):

| Have | Do |
|---|---|
| a YouTube link the person may watch | `bash engine/tools/recordings/fetch-youtube.sh <url> courses/<term>/<id>/sources/recordings`: sound and the Korean captions. Then `python3 engine/tools/recordings/vtt-to-text.py --start 1:58 x.ko.vtt > x.md`. Cleaned with the lecture at hand, these captions were better than any model on the computer |
| an m4a on a Mac | once: `brew install whisper-cpp` and the model `ggml-large-v3-turbo.bin` (1.6 GB from the whisper.cpp page on Hugging Face; ask first) into `~/.cache/whisper/`. Then `bash engine/tools/recordings/transcribe-mac.sh x.m4a` → `x.whisper.md`. It works in slices of ten minutes, a second run goes on where it stopped |
| Windows, or none of this works | the transcript of the phone's or Zoom's own recorder as text |

"repeated … times" or "no text from … to …" in the output: delete that slice in `x.whisper/` and run again.

Then, with the material of that class open:

1. Correct only what the context makes certain: technical terms, names, symbols read aloud. `[불명확]` for the rest. Check every number and date against the paper.
2. Write on top: what the class covered and where it stopped; a table time → topic → section of the notes; a numbered list of what the notes lack or say differently, each with its time; announcements.
3. Use that list: a missing step or a warning goes into the notes in the notes' own words (`remark`, `caution`). Hints for the exam go into the report and into `sources/exam.md`, not onto the site.
