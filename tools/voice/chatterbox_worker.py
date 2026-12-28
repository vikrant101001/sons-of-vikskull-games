"""Speaks lines with Chatterbox (Resemble AI, MIT licence), on this computer.

Called by make-voice.js, which decides which lines need doing:
    python chatterbox_worker.py jobs.json
jobs.json: {"voice": "my-voice.wav" or null, "exaggeration": 0.6, "cfg": 0.4, "jobs": [{"text": "...", "out": "x.wav"}]}
Each line is written as a 16-bit mono WAV; make-voice.js turns them into mp3s.
"""
import json, re, sys, wave, time
import numpy as np
import torch
from chatterbox.tts import ChatterboxTTS

spec = json.load(open(sys.argv[1], encoding="utf-8"))
torch.set_num_threads(max(1, torch.get_num_threads()))
print("Loading Chatterbox (the first run downloads the model, about 3 GB)...", flush=True)
model = ChatterboxTTS.from_pretrained(device="cpu")
if spec.get("voice"):
    model.prepare_conditionals(spec["voice"], exaggeration=spec["exaggeration"])

for i, job in enumerate(spec["jobs"]):
    t = time.time()
    torch.manual_seed(1234 + i)          # the same line comes out the same way each time
    kw = dict(exaggeration=spec["exaggeration"], cfg_weight=spec["cfg"], temperature=spec.get("temperature", 0.75))
    # "..." is a real pause: speak each side separately and leave a breath between
    parts = [p.strip() for p in re.split(r"(?<=\.\.\.)|(?<=…)", job["text"]) if p.strip()]
    pieces = []
    for p in parts:
        pieces.append(model.generate(p, **kw).squeeze().cpu().numpy().astype(np.float32))
        pieces.append(np.zeros(int(model.sr * 0.55), np.float32))
    a = np.concatenate(pieces[:-1])
    pcm = (np.clip(a, -1, 1) * 32767).astype("<i2")
    with wave.open(job["out"], "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(model.sr); w.writeframes(pcm.tobytes())
    print(f"DONE {i}", f"{time.time() - t:.0f}s", job["text"], flush=True)
