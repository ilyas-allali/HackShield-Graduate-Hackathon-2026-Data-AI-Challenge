"use client";
import { useI18n } from "@/i18n/client";
import { useEffect, useRef, useState } from "react";
import { Camera, UploadCloud } from "lucide-react";
import { photoAdvice } from "@/lib/photo-quality";

async function checkPhoto(file: File) {
  if (file.size > 8 * 1024 * 1024) return "Over 8 MB. Choose a smaller photo.";
  const bitmap = await createImageBitmap(file);
  try {
    const scale = 256 / Math.max(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw Error();
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return photoAdvice(bitmap.width, bitmap.height, context.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width);
  } finally {
    bitmap.close();
  }
}

function PhotoFeedback({ file }: { file: File }) {
  const { t: tr } = useI18n();
  const [message, setMessage] = useState("Checking photo clarity…");
  useEffect(() => {
    let active = true;
    checkPhoto(file).catch(() => "Preview check unavailable. Open the photo and check focus and lighting.")
      .then(result => { if (active) setMessage(result); });
    return () => { active = false; };
  }, [file]);
  return <small role="status">{tr(message)}</small>;
}

export function SupportingFiles({ required = false }: { required?: boolean }) {
  const { t: tr } = useI18n();
  const [files, setFiles] = useState<File[]>([]);
  const field = useRef<HTMLFieldSetElement>(null);
  useEffect(() => {
    const form = field.current?.form;
    function append(event: FormDataEvent) {
      for (const file of files) event.formData.append("files", file);
    }
    function reset() { setFiles([]); }
    form?.addEventListener("formdata", append);
    form?.addEventListener("reset", reset);
    return () => {
      form?.removeEventListener("formdata", append);
      form?.removeEventListener("reset", reset);
    };
  }, [files]);

  function add(input: HTMLInputElement) {
    const selected = Array.from(input.files || []);
    setFiles(current => [...current, ...selected]);
    input.value = "";
  }
  return <fieldset ref={field} className="cs-photo-field">
    <legend>{tr("Supporting documents")}{tr(required ? " (required)" : "")}</legend>
    <p><strong>{tr("Photograph the damage safely.")}</strong>{" "}{tr("Start with the whole vehicle, then take a close-up of each damaged area. Use daylight, avoid glare and tap to focus. Check the details before submitting.")}</p>
    <div className="cs-two">
      <label className="cs-upload"><span className="cs-upload-icon"><Camera size={22} /></span><strong>{tr("Take a photo")}</strong>
        <small>{tr("Opens the camera on a phone")}</small>
        <span className="cs-upload-cta" aria-hidden>{tr("Open camera")}</span>
        <input type="file" aria-label={tr("Take a photo")} accept="image/jpeg,image/png,image/webp" capture="environment" onChange={e => add(e.currentTarget)} />
      </label>
      <label className="cs-upload"><span className="cs-upload-icon"><UploadCloud size={22} /></span><strong>{tr("Choose files")}</strong>
        <small>{tr("Photos, PDF estimates or voice notes")}</small>
        <span className="cs-upload-cta" aria-hidden>{tr("Browse files")}</span>
        <input type="file" aria-label={tr("Choose supporting files")} multiple accept=".pdf,.jpg,.jpeg,.png,.webp,.svg,.wav,.mp3,.ogg,.webm,.m4a,.txt" onChange={e => add(e.currentTarget)} />
      </label>
    </div>
    <small>{tr("Photos, estimates or recordings · 8 MB per file · 32 MB per submission")}</small>
    {files.map((file, i) => <div className="cs-file-review" key={i}>
      <div><strong>{file.name}</strong>
        {(/^(image\/(jpeg|png|webp))$/.test(file.type) || /\.(jpe?g|png|webp)$/i.test(file.name)) && <PhotoFeedback key={file.name + file.lastModified + file.size} file={file} />}
      </div>
      <button type="button" className="cs-link" aria-label={tr("Remove {0}", String(file.name))} onClick={() => setFiles(files.filter((_, index) => index !== i))}>{tr("Remove")}</button>
    </div>)}
  </fieldset>;
}
