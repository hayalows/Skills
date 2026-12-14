# Restart-safe recovery for the completed Phase A run.
# Execute in a fresh Colab Python session. Does not load or train the teacher.
# Configure the experiment BEFORE loading any model.
import os, json, random, hashlib, subprocess, gc, time, re, shutil, sys
from pathlib import Path
os.environ["HF_HUB_DISABLE_TELEMETRY"]="1"
os.environ["TOKENIZERS_PARALLELISM"]="false"
os.environ["WANDB_DISABLED"]="true"
from unsloth import FastLanguageModel
import torch
import numpy as np
from datasets import Dataset
from transformers import Trainer, TrainingArguments
import transformers, importlib.metadata
from huggingface_hub import model_info
from sklearn.metrics import f1_score, precision_score, recall_score
from google.colab import drive
assert torch.cuda.is_available(),"Select a GPU runtime"
VRAM=torch.cuda.get_device_properties(0).total_memory/2**30
print(torch.cuda.get_device_name(0),round(VRAM,2),"GiB")
TEACHER_CANDIDATES=["unsloth/Qwen3-14B-unsloth-bnb-4bit","unsloth/Qwen3-8B-unsloth-bnb-4bit","unsloth/Qwen3-4B-unsloth-bnb-4bit"]
if VRAM<13: TEACHER_CANDIDATES=TEACHER_CANDIDATES[1:]
if VRAM<10: TEACHER_CANDIDATES=TEACHER_CANDIDATES[-1:]
STUDENT="unsloth/Qwen3-4B-unsloth-bnb-4bit" # smaller option: unsloth/Qwen3-1.7B-unsloth-bnb-4bit
# Optional more recent architecture: STUDENT="Qwen/Qwen3.5-4B"; uses 16-bit LoRA instead.
MAX_LEN=1024
TEACHER_STEPS=100
STUDENT_STEPS=120
SEED=731
EXPORT_Q3=False # set True before running if you want an additional smaller/lower-quality GGUF
RUN_CPU_QUANT_BENCH=True
PIN="0340345a2942689b8005d5d1211161888238d17f"
random.seed(SEED); np.random.seed(SEED); torch.manual_seed(SEED)
drive.mount("/content/drive")

SAVE=Path("/content/drive/MyDrive/MasterCraft Frontier 0.2/20261214-221720")
recovery=SAVE/"phase-b-recovery.json"
assert recovery.is_file(), f"Missing recovery bundle: {recovery}"
data=json.loads(recovery.read_text(encoding="utf-8"))
required=["teacher_name","teacher_revision","teacher_rows","teacher_base","teacher_val","teacher_hist","accepted","val","exam","replica","labels","SYSTEM"]
assert all(k in data for k in required), "Incomplete recovery bundle"
for k in required: globals()[k]=data[k]
assert len(teacher_base)==len(teacher_val)==len(val)==50
assert len(accepted)==74 and len(teacher_rows)==415
assert len(teacher_hist["exam"])==len(exam)==80
assert len(teacher_hist["replica"])==len(replica)==60
ROOT=Path("/content")/("mastercraft-student-"+time.strftime("%Y%m%d-%H%M%S",time.gmtime()))
ROOT.mkdir(exist_ok=True)
def write_json(p,d):
    p=Path(p); tmp=p.with_suffix(p.suffix+".tmp"); tmp.write_text(json.dumps(d,indent=2,ensure_ascii=False),encoding="utf-8"); tmp.replace(p)
def run(args,**kwargs): return subprocess.check_output([str(x) for x in args],**kwargs)
def clean_gpu():
    gc.collect(); torch.cuda.empty_cache()
def canonical(goals): return json.dumps({"goals":sorted(set(goals))},separators=(",",":"))
def parse_answer(s):
    s=re.sub(r"^.*?</think>\s*","",s.strip(),flags=re.S)
    try:
        x=json.loads(s)
        if not isinstance(x,dict) or set(x)!={"goals"} or not isinstance(x["goals"],list): return None
        if not all(isinstance(g,str) and g in labels for g in x["goals"]): return None
        if len(x["goals"])!=len(set(x["goals"])): return None
        return sorted(x["goals"])
    except (ValueError,TypeError): return None
# Real response-only loss, checkpointed LoRA and a one-backward-pass memory probe.
from torch.nn.utils.rnn import pad_sequence
from torch.utils.data import DataLoader
def messages(q): return [{"role":"system","content":SYSTEM},{"role":"user","content":q}]
def prompt_ids(tok,q):
    return tok.apply_chat_template(messages(q),tokenize=True,return_dict=False,add_generation_prompt=True,enable_thinking=False)
def encode_row(tok,row):
    prefix=prompt_ids(tok,row["query"])
    suffix=tok(canonical(row["goals"])+tok.eos_token,add_special_tokens=False)["input_ids"]
    ids=prefix+suffix
    if len(ids)>MAX_LEN: raise ValueError(f"Prompt exceeds context: {len(ids)} tokens. Increase MAX_LEN only if memory allows.")
    return dict(input_ids=ids,labels=[-100]*len(prefix)+suffix)
def make_data(tok,rows):
    return Dataset.from_list([encode_row(tok,r) for r in rows])
def collator(tok):
    def collate(rows):
        x=pad_sequence([torch.tensor(r["input_ids"]) for r in rows],batch_first=True,padding_value=tok.pad_token_id)
        y=pad_sequence([torch.tensor(r["labels"]) for r in rows],batch_first=True,padding_value=-100)
        lengths=torch.tensor([len(r["input_ids"]) for r in rows])
        return dict(input_ids=x,labels=y,attention_mask=(torch.arange(x.shape[1])[None,:]<lengths[:,None]).long())
    return collate
def load_model(name):
    info=model_info(name); revision=info.sha
    fp16=not torch.cuda.is_bf16_supported()
    is35="Qwen3.5" in name
    m,t=FastLanguageModel.from_pretrained(model_name=name,revision=revision,max_seq_length=MAX_LEN,
        dtype=torch.float16 if fp16 else torch.bfloat16,load_in_4bit=not is35,load_in_16bit=is35,full_finetuning=False,trust_remote_code=False)
    if t.pad_token_id is None: t.pad_token=t.eos_token
    return m,t,revision
def attach(m):
    return FastLanguageModel.get_peft_model(m,r=16,lora_alpha=16,lora_dropout=0,bias="none",
        target_modules=["q_proj","k_proj","v_proj","o_proj","gate_proj","up_proj","down_proj"],
        use_gradient_checkpointing="unsloth",random_state=SEED)
def preflight(m,t,rows):
    FastLanguageModel.for_training(m)
    sample=max(rows,key=lambda r:len(prompt_ids(t,r["query"])))
    batch=collator(t)([encode_row(t,sample)])
    batch={k:v.to("cuda") for k,v in batch.items()}
    m.zero_grad(set_to_none=True)
    loss=m(**batch).loss
    assert torch.isfinite(loss).item(),"Nonfinite preflight loss"
    loss.backward(); m.zero_grad(set_to_none=True)
    del batch,loss; clean_gpu()
    free,total=torch.cuda.mem_get_info()
    if free<512*2**20: raise torch.cuda.OutOfMemoryError("Less than 512 MiB free after backward probe")
    print("Backward probe passed; free GiB:",round(free/2**30,2))
def select_teacher():
    attempts=[]
    for name in TEACHER_CANDIDATES:
        m=t=None
        try:
            print("Trying",name,flush=True)
            m,t,revision=load_model(name); m=attach(m)
            preflight(m,t,teacher_rows)
            attempts.append(dict(model=name,revision=revision,status="probe_pass"))
            write_json(SAVE/"teacher-probes.json",attempts)
            return m,t,name,revision
        except Exception as e:
            attempts.append(dict(model=name,status="probe_failed",error=str(e)[:500]))
            write_json(SAVE/"teacher-probes.json",attempts)
            print("Candidate failed:",type(e).__name__,str(e)[:300],flush=True)
        finally:
            # Only successful model is retained via return reference.
            if attempts and attempts[-1]["status"]=="probe_failed":
                del m,t; clean_gpu()
    raise RuntimeError("No candidate passed. Inspect teacher-probes.json; reduce context or switch to a smaller model.")
@torch.inference_mode()
def predict(m,t,rows):
    FastLanguageModel.for_inference(m); output=[]
    for r in rows:
        ids=torch.tensor([prompt_ids(t,r["query"])],device="cuda")
        y=m.generate(input_ids=ids,attention_mask=torch.ones_like(ids),max_new_tokens=96,do_sample=False,pad_token_id=t.pad_token_id,use_cache=True)
        raw=t.decode(y[0,ids.shape[1]:],skip_special_tokens=True)
        output.append(dict(query=r["query"],expected=sorted(r["goals"]),predicted=parse_answer(raw),raw=raw))
    return output
def metrics(rows):
    true=np.array([[g in r["expected"] for g in labels] for r in rows])
    pred=np.array([[g in (r["predicted"] or []) for g in labels] for r in rows])
    valid=np.array([r["predicted"] is not None for r in rows])
    direct=~true.any(1)
    return dict(n=len(rows),valid_json=float(valid.mean()),exact=float((valid&(true==pred).all(1)).mean()),
        micro_f1=float(f1_score(true,pred,average="micro",zero_division=0)),precision=float(precision_score(true,pred,average="micro",zero_division=0)),
        recall=float(recall_score(true,pred,average="micro",zero_division=0)),direct_n=int(direct.sum()),false_activation=int((direct&pred.any(1)).sum()),direct_invalid=int((direct&~valid).sum()))
def fit(m,t,rows,folder,steps):
    FastLanguageModel.for_training(m)
    train_ds=make_data(t,rows); eval_ds=make_data(t,val)
    args=TrainingArguments(output_dir=str(folder),per_device_train_batch_size=1,gradient_accumulation_steps=4,
        per_device_eval_batch_size=1,max_steps=steps,learning_rate=8e-5,warmup_steps=max(1, (steps + 19)//20),
        lr_scheduler_type="cosine",weight_decay=.01,optim="adamw_8bit",fp16=not torch.cuda.is_bf16_supported(),
        bf16=torch.cuda.is_bf16_supported(),logging_steps=5,save_strategy="steps",save_steps=25,save_total_limit=2,
        eval_strategy="steps",eval_steps=25,load_best_model_at_end=True,metric_for_best_model="eval_loss",
        greater_is_better=False,report_to="none",seed=SEED,remove_unused_columns=False)
    trainer=Trainer(model=m,args=args,train_dataset=train_ds,eval_dataset=eval_ds,data_collator=collator(t))
    trainer.train(); m.save_pretrained(str(folder/"adapter")); t.save_pretrained(str(folder/"adapter"))
    write_json(folder/"history.json",trainer.state.log_history)
    del trainer; clean_gpu()
    return m

clean_gpu()
free,total=torch.cuda.mem_get_info()
print("GPU free GiB:",round(free/2**30,2),"of",round(total/2**30,2))
assert free/2**30>=8, "GPU still occupied. Do not load the student until a fresh GPU session is available."
print("Recovered Phase A results:",len(accepted),"accepted examples")
print("Teacher validation:",metrics(teacher_val))
print("Teacher historical:",{k:metrics(v) for k,v in teacher_hist.items()})
# Phase B: train a portable student. It learns from original labels, weak examples and the filtered pool.
student_dir=SAVE/"student"; student_dir.mkdir(parents=True,exist_ok=True)
student,st,student_revision=load_model(STUDENT); student=attach(student)
student_rows=teacher_rows+accepted
preflight(student,st,student_rows)
with student.disable_adapter():
    student_base=predict(student,st,val)
student=fit(student,st,student_rows,student_dir,STUDENT_STEPS)
student_val=predict(student,st,val)
write_json(student_dir/"validation.json",{"base":metrics(student_base),"trained":metrics(student_val),"base_rows":student_base,"trained_rows":student_val,"model":STUDENT,"revision":student_revision,"training_rows":len(student_rows)})
with student.disable_adapter():
    student_hist_base={k:predict(student,st,v) for k,v in [("exam",exam),("replica",replica)]}
student_hist={k:predict(student,st,v) for k,v in [("exam",exam),("replica",replica)]}
report={"status":"research_only","teacher":teacher_name,"teacher_revision":teacher_revision,"student":STUDENT,"student_revision":student_revision,
    "teacher_filtered":len(accepted),"historical":{k:{"teacher":metrics(teacher_hist[k]),"student_base":metrics(student_hist_base[k]),"student_trained":metrics(student_hist[k])} for k in student_hist},
    "validation":{"teacher_base":metrics(teacher_base),"teacher_trained":metrics(teacher_val),"student_base":metrics(student_base),"student_trained":metrics(student_val)},
    "fresh_independent_test":"not_run","windows_test":"not_run"}
write_json(student_dir/"historical-rows.json",{"base":student_hist_base,"trained":student_hist})
write_json(SAVE/"report.json",report)
print(json.dumps(report,indent=2))

print("PHASE B COMPLETED SUCCESSFULLY")
