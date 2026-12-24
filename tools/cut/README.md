# The network that finds a figure

`public/cut/model.bin` is [Silueta](https://huggingface.co/jellybox/silueta), a small [U²-Net](https://github.com/xuebinqin/U-2-Net) (Apache 2.0), changed so it runs fast in a browser: its whole-number convolutions are ordinary ones again, while the weights stay whole numbers on disk.

1. `pip install onnx numpy` and put `silueta_320.onnx` here as `silueta.onnx`.
2. `python convert.py 127` writes `s127.onnx`; gzip it to `public/cut/model.bin`.
3. Give the box in `src/cut/worker.js` and `src/cut/cut.js` a new number.

It runs with [ONNX Runtime Web](https://onnxruntime.ai) (MIT).
