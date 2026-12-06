"""Speech synthesis. The real model is optional; everything else runs without it."""

from typing import Protocol

import numpy as np

MODEL_ID = "ai4bharat/indic-parler-tts"

# Indic Parler-TTS is steered by a plain-English description. Slow and clear suits
# learners; Sindhi has no named voices in this checkpoint, so none is requested.
DEFAULT_DESCRIPTION = (
    "A female speaker speaks slowly and clearly in Sindhi, with a calm tone. "
    "The recording is of very high quality, very close up, with no background noise."
)


class Synthesizer(Protocol):
    sample_rate: int

    def synthesize(self, text: str) -> np.ndarray: ...


class ModelNotInstalledError(RuntimeError):
    pass


class ParlerSynthesizer:
    """Indic Parler-TTS (Apache-2.0). Downloads ~3.5 GB on first use (cached by Hugging Face)."""

    def __init__(self, description: str = DEFAULT_DESCRIPTION, device: str = "cpu") -> None:
        try:
            import torch
            from parler_tts import ParlerTTSForConditionalGeneration
            from transformers import AutoTokenizer
        except ImportError as error:
            raise ModelNotInstalledError(
                "The speech model is not installed. Run: uv sync --extra model"
            ) from error

        self._torch = torch
        self._device = device
        self._model = ParlerTTSForConditionalGeneration.from_pretrained(MODEL_ID).to(device)
        self._prompt_tokenizer = AutoTokenizer.from_pretrained(MODEL_ID)
        self._description_tokenizer = AutoTokenizer.from_pretrained(
            self._model.config.text_encoder._name_or_path
        )
        self._description = self._description_tokenizer(description, return_tensors="pt").to(device)
        self.sample_rate: int = self._model.config.sampling_rate

    def synthesize(self, text: str) -> np.ndarray:
        torch = self._torch
        torch.manual_seed(0)  # same text -> same voice and delivery across runs
        prompt = self._prompt_tokenizer(text, return_tensors="pt").to(self._device)
        with torch.inference_mode():
            generation = self._model.generate(
                input_ids=self._description.input_ids,
                attention_mask=self._description.attention_mask,
                prompt_input_ids=prompt.input_ids,
                prompt_attention_mask=prompt.attention_mask,
            )
        return generation.cpu().numpy().squeeze().astype(np.float32)
