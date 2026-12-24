# 2. The twelve voices, the word pieces and the small tables.
from export import *
import json,sentencepiece as sp
from pocket_tts.data.audio import audio_read
from pocket_tts.data.audio_utils import convert_audio
import pocket_tts.models.tts_model as tm
V=[('caro','f','caro_davy'),('alba','f','casual'),('anna','f','p228_023_enhanced'),('fay','f','p244_023_enhanced'),('nia','f','p262_023_enhanced'),('eve','f','p361_023_enhanced'),('bill','m','bill_boerst'),('stuart','m','stuart_bell'),('peter','m','peter_yearsley'),('carl','m','p254_023_enhanced'),('paul','m','p259_023_enhanced'),('mike','m','p360_023_enhanced')]
from pathlib import Path
arr={};info=[]
for n,g,f in V:
    a,r=audio_read(Path(f'v/{f}.wav'));a=convert_audio(a,r,24000,1)[...,:24000*12];a=tm.end_on_pause(a,24000);z=mi.encode_to_latent(a[None])[0];arr['v_'+n]=z.numpy();info.append([n,g,z.shape[0]]);print(n,round(a.shape[-1]/24000,1),'s',z.shape,float(z.std()))
arr.update(embed=lm.conditioner.embed.weight.numpy(),inp=lm.input_linear.weight.numpy(),bos=lm.bos_emb.numpy(),bosv=lm.bos_before_voice[0,0].numpy(),spk=lm.speaker_proj_weight.numpy())
s=sp.SentencePieceProcessor('mk/tokenizer.model');voc=[[s.id_to_piece(i),round(s.get_score(i),4),int(s.is_control(i))+2*int(s.is_unknown(i))+4*int(s.is_byte(i))] for i in range(s.vocab_size())]
json.dump({'voices':info,'vocab':voc},open('mo/pack.json','w'),ensure_ascii=False);np.savez('mo/pack.npz',**arr);print({k:v.shape for k,v in arr.items()});print(voc[:45]);print(M.eos_threshold,M.temp,M.noise_clamp,M.model_recommended_frames_after_eos,M.pad_with_spaces_for_short_inputs,M._TOKENS_PER_SECOND_ESTIMATE,M._GEN_SECONDS_PADDING)
