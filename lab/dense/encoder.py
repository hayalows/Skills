"""Local CPU sentence encoders. No model download or custom model code."""
import hashlib
from pathlib import Path
import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer

ort.disable_telemetry_events()

PINS = {
    'mini': (
        'Xenova/all-MiniLM-L6-v2', '751bff37182d3f1213fa05d7196b954e230abad9',
        'onnx/model_quantized.onnx', 'afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1',
        'tokenizer.json', 'da0e79933b9ed51798a3ae27893d3c5fa4a201126cef75586296df9b4d2c62a0'),
    'e5small': (
        'intfloat/multilingual-e5-small', '614241f622f53c4eeff9890bdc4f31cfecc418b3',
        'onnx/model_qint8_avx512_vnni.onnx', 'dd476dd0c2514e9b9be83aeb3853fac0763e0bdf4a71645407587d77c48a2d88',
        'onnx/tokenizer.json', '0b44a9d7b51c3c62626640cda0e2c2f70fdacdc25bbbd68038369d14ebdf4c39')
}


def check(path, expected):
    with path.open('rb') as f:
        if hashlib.file_digest(f, 'sha256').hexdigest() != expected:
            raise ValueError(f'Wrong checksum for {path}')


class Encoder:
    def __init__(self, folder, model):
        self.model = model
        _, _, file, checksum, tok, tok_hash = PINS[model]
        directory = Path(folder) / model
        net, vocab = directory / Path(file).name, directory / Path(tok).name
        check(net, checksum)
        check(vocab, tok_hash)
        self.tokenizer = Tokenizer.from_file(str(vocab))
        self.tokenizer.no_padding()
        self.tokenizer.enable_truncation(max_length=192)
        cfg = ort.SessionOptions()
        cfg.intra_op_num_threads = 2
        cfg.inter_op_num_threads = 1
        self.session = ort.InferenceSession(str(net), cfg, providers=['CPUExecutionProvider'])

    def encode(self, texts, query=False):
        prefix = ('query: ' if query else 'passage: ') if self.model == 'e5small' else ''
        # Individual calls avoid different quantization ranges for arbitrary batch neighbours.
        rows = []
        for text in texts:
            ids = np.asarray([self.tokenizer.encode(prefix + text).ids], dtype=np.int64)
            feed = dict(input_ids=ids, attention_mask=np.ones_like(ids), token_type_ids=np.zeros_like(ids))
            v = self.session.run(None, feed)[0][0].mean(axis=0)
            rows.append(v / np.linalg.norm(v))
        output = np.stack(rows)
        if output.shape != (len(texts), 384) or not np.allclose(np.linalg.norm(output, axis=1), 1):
            raise ValueError('Invalid embedding')
        return output
