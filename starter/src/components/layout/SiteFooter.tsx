import { site } from "@/config/site";

export function SiteFooter() {
  return (
    <footer className="relative z-10 border-t border-border bg-bg">
      <div className="container-content flex flex-col gap-2 py-10 text-step--1 text-muted sm:flex-row sm:justify-between">
        <p>{site.name}</p>
        {/* Business details (address, phone, hours) go here once the owner confirms them. */}
        <p>Built with the Universal 3D Website starter kit.</p>
      </div>
    </footer>
  );
}
