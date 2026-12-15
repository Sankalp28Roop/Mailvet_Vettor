import { Footer } from "@/components/Footer";
import { MailVetWorkspace } from "@/components/MailVetWorkspace";

export default function Home() {
  return (
    <div className="bg-dot-grid relative flex min-h-screen w-full flex-col overflow-x-hidden bg-[#050505]">
      {/* Subtle dark charcoal top glow + faint champagne-gold ambient corner glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-[520px] bg-[radial-gradient(ellipse_at_top,_rgba(255,255,255,0.03),_transparent_70%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -right-32 -top-32 -z-10 h-[480px] w-[480px] rounded-full bg-[radial-gradient(circle,_#E5C158,_transparent_70%)] opacity-[0.04] blur-3xl"
      />

      <MailVetWorkspace />

      <Footer />
    </div>
  );
}
