
import { CookingPot, Storefront } from "@phosphor-icons/react";

interface RestaurantLogoProps {
  name: string;
  cardType: "food_hack" | "recipe";
  size?: "sm" | "md";
}

export default function RestaurantLogo({
  name,
  cardType,
  size = "md",
}: RestaurantLogoProps) {
  if (cardType === "recipe") {
    return (
      <div
        className={`${
          size === "sm" ? "w-6 h-6 rounded-md" : "w-8 h-8 rounded-xl"
        } bg-accent-soft border border-accent-ink/25 flex items-center justify-center shrink-0`}
        title={name || "Home Recipe"}
      >
        <CookingPot
          className={`${size === "sm" ? "w-3.5 h-3.5" : "w-4 h-4"} text-accent-ink`}
          weight="duotone"
        />
      </div>
    );
  }

  const key = (name || "").toLowerCase().trim();
  const dim = size === "sm" ? "w-6 h-6" : "w-8 h-8";

  // Domino's tilted domino mark
  if (key.includes("domino")) {
    return (
      <div className={`${dim} flex items-center justify-center shrink-0`} title={name}>
        <svg viewBox="0 0 32 32" className="w-full h-full">
          <g transform="rotate(-45 16 16)">
            <rect x="9" y="3" width="14" height="12" rx="2.5" fill="#E31837" />
            <circle cx="16" cy="9" r="1.8" fill="#FFFFFF" />
            <rect x="9" y="17" width="14" height="12" rx="2.5" fill="#006491" />
            <circle cx="13.5" cy="21" r="1.6" fill="#FFFFFF" />
            <circle cx="18.5" cy="25" r="1.6" fill="#FFFFFF" />
          </g>
        </svg>
      </div>
    );
  }

  // McDonald's Golden Arches
  if (key.includes("mcdonald")) {
    return (
      <div
        className={`${dim} rounded-xl bg-[#DA291C] flex items-center justify-center shrink-0 shadow-xs`}
        title={name}
      >
        <svg viewBox="0 0 24 24" className="w-4.5 h-4.5">
          <path
            d="M4 18V9.5C4 6.8 6.2 5 8 5c1.8 0 3.2 1.8 4 5 .8-3.2 2.2-5 4-5 1.8 0 4 1.8 4 4.5V18"
            fill="none"
            stroke="#FFC72C"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    );
  }

  // Chipotle
  if (key.includes("chipotle")) {
    return (
      <div
        className={`${dim} rounded-xl bg-[#451400] flex items-center justify-center shrink-0 shadow-xs`}
        title={name}
      >
        <svg viewBox="0 0 24 24" className="w-4.5 h-4.5">
          <path
            d="M12 4c-3.5 2-5.5 5.5-4.5 9.5.7 2.8 3 4.8 4.5 5.5 1.5-.7 3.8-2.7 4.5-5.5C17.5 9.5 15.5 6 12 4Z"
            fill="#A81612"
            stroke="#F5E6D3"
            strokeWidth="1.4"
          />
        </svg>
      </div>
    );
  }

  // Chick-fil-A
  if (key.includes("chick")) {
    return (
      <div
        className={`${dim} rounded-xl bg-[#E51636] text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs`}
        title={name}
      >
        C
      </div>
    );
  }

  // In-N-Out
  if (key.includes("in-n-out") || key.includes("innout")) {
    return (
      <div
        className={`${dim} rounded-xl bg-[#D9272E] flex items-center justify-center shrink-0 shadow-xs`}
        title={name}
      >
        <svg viewBox="0 0 24 24" className="w-4.5 h-4.5">
          <path
            d="M5 15h10v2l5-4-5-4v2H5v4Z"
            fill="#FFE100"
          />
        </svg>
      </div>
    );
  }

  // Starbucks
  if (key.includes("starbucks")) {
    return (
      <div
        className={`${dim} rounded-full bg-[#00704A] text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs`}
        title={name}
      >
        ★
      </div>
    );
  }

  // Taco Bell
  if (key.includes("taco")) {
    return (
      <div
        className={`${dim} rounded-xl bg-[#702082] text-[#F5D0FE] font-bold text-[11px] flex items-center justify-center shrink-0 shadow-xs`}
        title={name}
      >
        TB
      </div>
    );
  }

  // Popeyes
  if (key.includes("popeyes")) {
    return (
      <div
        className={`${dim} rounded-xl bg-[#F26522] text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs`}
        title={name}
      >
        P
      </div>
    );
  }

  // Panda Express
  if (key.includes("panda")) {
    return (
      <div
        className={`${dim} rounded-xl bg-[#D12027] text-white font-bold text-[11px] flex items-center justify-center shrink-0 shadow-xs`}
        title={name}
      >
        PE
      </div>
    );
  }

  // Wendy's
  if (key.includes("wendy")) {
    return (
      <div
        className={`${dim} rounded-xl bg-[#E2231A] text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs`}
        title={name}
      >
        W
      </div>
    );
  }

  // Burger King
  if (key.includes("burger king")) {
    return (
      <div
        className={`${dim} rounded-xl bg-[#F5EBDC] border border-[#D62300]/30 text-[#D62300] font-extrabold text-[10px] flex items-center justify-center shrink-0`}
        title={name}
      >
        BK
      </div>
    );
  }

  // Subway
  if (key.includes("subway")) {
    return (
      <div
        className={`${dim} rounded-xl bg-[#008C15] text-[#FFC600] font-extrabold text-xs flex items-center justify-center shrink-0 shadow-xs`}
        title={name}
      >
        S
      </div>
    );
  }

  // Fallback for any other restaurant
  const initials = name
    ? name
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() || "")
        .join("")
    : "";

  return (
    <div
      className={`${dim} rounded-xl bg-[#F8FAFC] border border-slate-200 flex items-center justify-center text-brand-navy font-bold text-[11px] shrink-0`}
      title={name || "Fast-Food Hack"}
    >
      {initials || <Storefront className="w-4 h-4 text-brand-navy" weight="duotone" />}
    </div>
  );
}
