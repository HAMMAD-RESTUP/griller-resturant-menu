import Image from "next/image";
import logo from "@/app/griller-logo.png";

export default function BrandLogo({ className = "h-auto w-44", priority = false }) {
  return (
    <Image
      src={logo}
      alt="Griller Newbury London"
      className={className}
      priority={priority}
      sizes="(max-width: 640px) 160px, 220px"
    />
  );
}
