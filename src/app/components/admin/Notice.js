import Icon from "@/app/components/Icon";

export default function Notice({ type = "error", children }) {
  if (!children) return null;

  const success = type === "success";
  const style = success
    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
    : "border-red-200 bg-red-50 text-red-800";

  return (
    <div className={`flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm ${style}`}>
      <Icon name={success ? "check" : "warning"} className="mt-0.5 h-5 w-5 shrink-0" />
      <p>{children}</p>
    </div>
  );
}
