# Making the files in public/voice

Only needed to change the voices or the model.

1. `pip install torch torchaudio pocket-tts sentencepiece onnx onnxruntime`
2. Put `model.safetensors`, `tokenizer.model`, `config.yaml` and `run_tts.py` of [Izahat2/MakoraTTS-18M](https://huggingface.co/Izahat2/MakoraTTS-18M) in `mk/`, the recordings named in `pack.py` from [kyutai/tts-voices](https://huggingface.co/kyutai/tts-voices) in `v/`, and make a folder `mo/`.
3. `python export.py && python pack.py && python shrink.py`
4. Give the box in `src/voice/worker.js` and `src/voice/mouth.js` a new number, so devices fetch the new files.

The network that listens to a recording (39 MB) stays here: the game only gets what it heard, about 8 KB for each voice.

| Part | From | Licence |
| --- | --- | --- |
| Model | [MakoraTTS 18M](https://huggingface.co/Izahat2/MakoraTTS-18M), built on [Kyutai Pocket TTS](https://github.com/kyutai-labs/pocket-tts) | CC BY 4.0, changed: split, exported and made smaller |
| Caro, Bill, Stuart, Peter | [Voice-Zero](https://github.com/OwenTyme/voice-zero) | CC0 |
| Alba | Alba MacKenna | CC BY 4.0 |
| Anna, Fay, Nia, Eve, Carl, Paul, Mike | [VCTK](https://datashare.ed.ac.uk/handle/10283/3443), speakers p228, p244, p262, p361, p254, p259, p360 | CC BY 4.0 |
| Runtime | [ONNX Runtime Web](https://onnxruntime.ai) | MIT |
