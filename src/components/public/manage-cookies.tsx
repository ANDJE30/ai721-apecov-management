import { resetConsent } from "@/app/actions/consent";

export function ManageCookiesButton({ className = "" }: { className?: string }) {
  return (
    <form action={resetConsent} className="inline">
      <button type="submit" className={className}>
        Gérer les cookies
      </button>
    </form>
  );
}
