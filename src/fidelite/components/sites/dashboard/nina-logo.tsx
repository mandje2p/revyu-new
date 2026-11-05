import Image from "next/image";
import { withBase } from "@/lib/base-path";
import { cn } from "@/lib/utils";

/**
 * « Nina Fidélité » logo with Nina's head swaying like on ninaapp.co: the head is its own image,
 * laid over the words (nina-fidelite-logo.png is the same logo in one piece). Size it with a height class.
 */
export function NinaFideliteLogo({ className, priority }: { className?: string; priority?: boolean }) {
  return (
    <span role="img" aria-label="Nina Fidélité" className={cn("relative inline-block aspect-[981/360] shrink-0", className)}>
      <Image src={withBase("/sites/ninaapp/nina-fidelite-logo-texte.png")} alt="" width={981} height={360} priority={priority} className="absolute inset-0 size-full" />
      <Image
        src={withBase("/sites/ninaapp/nina-fidelite-tete.png")}
        alt=""
        width={401}
        height={360}
        priority={priority}
        className="nina-head-wiggle absolute top-0 left-0 h-full w-[40.88%]"
      />
    </span>
  );
}
