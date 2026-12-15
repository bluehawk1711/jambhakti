import Image from "next/image";

/** Shared gold monogram used for brand fallbacks and the notch navbar. */
export default function LogoIcon({ className }: { className?: string }) {
  return (
    <Image
      src="/brand/favicon-96x96-20261215.png"
      alt=""
      aria-hidden
      width={96}
      height={96}
      className={className}
    />
  );
}
