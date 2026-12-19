import { Check, CircleAlert } from "lucide-react";

interface Props {
  text: string;
  tone: "info" | "error";
  onClose: () => void;
}

/** The dark message bar at the bottom, shared by the staff app and the platform admin. */
export function ToastBar({ text, tone, onClose }: Props) {
  const error = tone === "error";
  const Icon = error ? CircleAlert : Check;
  return (
    <div
      role={error ? "alert" : "status"}
      className="admin-toast-in pointer-events-auto flex max-w-xl items-center gap-3.5 rounded-lg bg-plum py-2.5 pr-2.5 pl-3 text-[15px] font-medium text-white shadow-float"
    >
      <span className={`flex size-9 shrink-0 items-center justify-center rounded-full text-ink ${error ? "bg-alert-soft" : "bg-orchid"}`}>
        <Icon aria-hidden size={19} strokeWidth={2.6} />
      </span>
      <span>{text}</span>
      <button type="button" onClick={onClose} className="h-10 shrink-0 rounded-md bg-plum-hi px-4 text-sm font-semibold hover:bg-plum-deep focus-visible:outline-orchid">
        OK
      </button>
    </div>
  );
}
