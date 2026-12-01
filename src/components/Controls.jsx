import { useEffect, useRef } from "react";
import { X } from "lucide-react";

export function IconButton({ label, icon: Icon, active, ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={"icon-button " + (active ? "active" : "")}
      {...props}
    >
      <Icon size={17} strokeWidth={1.7} />
    </button>
  );
}
export function Toggle({ checked, onChange, label }) {
  return (
    <button
      className="switch-row"
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onChange}
    >
      <span>{label}</span>
      <span className={"switch " + (checked ? "on" : "")}>
        <i />
      </span>
    </button>
  );
}
export function Modal({ title, children, close, wide = false }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={wide ? "wide-dialog" : ""}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) {
          const b = ref.current.getBoundingClientRect();
          if (
            e.clientX < b.left ||
            e.clientX > b.right ||
            e.clientY < b.top ||
            e.clientY > b.bottom
          )
            close();
        }
      }}
    >
      <div className="dialog-heading">
        <h2>{title}</h2>
        <IconButton label="Close dialog" icon={X} onClick={close} />
      </div>
      {children}
    </dialog>
  );
}
