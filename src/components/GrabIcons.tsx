import React from "react";

interface IconProps {
  className?: string;
}

export function GrabMealPlateIcon({ className = "w-14 h-14" }: IconProps) {
  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      <circle cx="40" cy="40" r="36" fill="#D9F2E4" />
      <ellipse cx="40" cy="58" rx="22" ry="3.5" fill="#B5E2C8" />
      {/* Plate */}
      <path d="M16 51C22 57 58 57 64 51H16Z" fill="#00883B" />
      <ellipse cx="40" cy="51" rx="24" ry="3.2" fill="#00B14F" />
      {/* Rice & Dish */}
      <path d="M27 50C27 42 33 38 41 38C49 38 54 42 54 50H27Z" fill="#FFF7EB" />
      <ellipse cx="47" cy="48.5" rx="7" ry="2.5" fill="#E85B48" />
      {/* Sunny Egg */}
      <ellipse cx="42" cy="36" rx="10" ry="7.5" fill="#FFFFFF" />
      <circle cx="43.5" cy="35" r="4.5" fill="#F59E0B" />
      {/* Fresh Spring Onion Rings */}
      <ellipse cx="26" cy="43" rx="3.2" ry="2.2" transform="rotate(-25 26 43)" stroke="#00883B" strokeWidth="2.2" />
      <ellipse cx="22" cy="36" rx="2.4" ry="1.8" transform="rotate(15 22 36)" stroke="#00B14F" strokeWidth="2" />
    </svg>
  );
}

export function GrabHarvestBasketIcon({ className = "w-14 h-14" }: IconProps) {
  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      <circle cx="40" cy="40" r="36" fill="#D9F2E4" />
      <ellipse cx="40" cy="60" rx="22" ry="3.5" fill="#B5E2C8" />
      {/* Bottle / Milk / Juice */}
      <rect x="26" y="21" width="12" height="23" rx="3" fill="#FFFFFF" />
      <rect x="29" y="17" width="6" height="4" rx="1.5" fill="#E85B48" />
      <rect x="26" y="29" width="12" height="9" fill="#E85B48" />
      {/* Pineapple / Produce */}
      <path d="M48 25L44 17L48 21L51 15L53 21L58 17L53 25Z" fill="#00883B" />
      <ellipse cx="50" cy="36" rx="8.5" ry="10.5" fill="#F59E0B" />
      <path d="M44 33L56 41M44 41L56 33" stroke="#D97706" strokeWidth="1.5" strokeLinecap="round" />
      {/* Green Grocery Basket */}
      <path d="M18 41H62L57 57H23L18 41Z" fill="#00B14F" />
      <rect x="16" y="38" width="48" height="4.5" rx="2" fill="#00883B" />
      {/* Basket Ribs */}
      <rect x="27" y="45" width="3" height="9" rx="1.5" fill="#006B2E" />
      <rect x="38.5" y="45" width="3" height="9" rx="1.5" fill="#006B2E" />
      <rect x="50" y="45" width="3" height="9" rx="1.5" fill="#006B2E" />
      {/* Basket Handle */}
      <path d="M24 41L46 47" stroke="#6EE7B7" strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  );
}

export function GrabExpressBoxIcon({ className = "w-14 h-14" }: IconProps) {
  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      <circle cx="40" cy="40" r="36" fill="#D9F2E4" />
      <ellipse cx="42" cy="60" rx="21" ry="3.5" fill="#B5E2C8" />
      {/* Parcel Box */}
      <rect x="24" y="27" width="34" height="27" rx="4" fill="#FFF1DC" />
      <rect x="24" y="27" width="16" height="27" rx="3" fill="#F5923E" />
      {/* Tape & Shipping Label */}
      <rect x="44" y="27" width="6" height="7" fill="#E07020" />
      <rect x="42" y="42" width="11" height="7" rx="1.5" fill="#FFFFFF" stroke="#E07020" strokeWidth="1.5" />
      <line x1="44.5" y1="45.5" x2="50.5" y2="45.5" stroke="#F5923E" strokeWidth="1.5" />
      {/* Hand Holding Box */}
      <path
        d="M11 40H24C27 40 29 37 32 37C33.5 37 33.5 39 32 40L29 42H35C36.5 42 36.5 44 35 44H29L36 46C37.5 46.5 37 48.5 35.5 48.5H28L33 51C34.5 51.5 33.5 53.5 32 53L22 50H11V40Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

export function GrabBatchChecklistIcon({ className = "w-14 h-14" }: IconProps) {
  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      <circle cx="40" cy="40" r="36" fill="#D9F2E4" />
      <ellipse cx="42" cy="61" rx="18" ry="3" fill="#B5E2C8" />
      {/* Clipboard Card */}
      <rect x="26" y="20" width="32" height="39" rx="5" fill="#FFF4DE" />
      <rect x="26" y="20" width="8" height="39" rx="4" fill="#F3D6A4" />
      {/* Checked Row 1 */}
      <rect x="30" y="26" width="8" height="8" rx="2" fill="#E85B48" />
      <path d="M32 30L33.6 31.8L36.5 28.2" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="42" y="28.5" width="11" height="3" rx="1.5" fill="#E85B48" />
      {/* Row 2 */}
      <rect x="30" y="38" width="8" height="8" rx="2" fill="#F5923E" />
      <rect x="42" y="40.5" width="11" height="3" rx="1.5" fill="#F5923E" />
      {/* Row 3 */}
      <rect x="30" y="49" width="8" height="8" rx="2" fill="#F5923E" />
      <rect x="42" y="51.5" width="11" height="3" rx="1.5" fill="#F5923E" />
      {/* Hand */}
      <path d="M16 42L27 40C29 40 30 42 28 43.5L23 46L29 47C30.5 47.5 30 49.5 28.5 49.5L22 50L16 54V42Z" fill="#FFFFFF" />
    </svg>
  );
}

export function GrabRiderVehicleIcon({ className = "w-14 h-14" }: IconProps) {
  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      <circle cx="40" cy="40" r="36" fill="#D9F2E4" />
      <ellipse cx="40" cy="59" rx="24" ry="3.5" fill="#B5E2C8" />
      {/* Car / Delivery Fleet Silhouette */}
      <path
        d="M17 44L22 33C24 29 29 27 37 27H46C51 27 56 30 59 36L63 38C65 39 66 42 66 46V52H15V47C15 45.5 16 44.5 17 44Z"
        fill="#00B14F"
      />
      <path d="M25 35L28 30H43L48 35H25Z" fill="#064E3B" />
      <path d="M47 35L45 30H50L55 35H47Z" fill="#064E3B" />
      {/* Grille & Headlight */}
      <path d="M56 44L64 43V47L56 47Z" fill="#FFFFFF" />
      <rect x="61" y="42" width="4" height="2.5" rx="1" fill="#FACC15" />
      <rect x="15" y="43" width="3.5" height="3.5" rx="1" fill="#E85B48" />
      {/* Side Stripe */}
      <path d="M21 44H53V47H21V44Z" fill="#00883B" />
      {/* Wheels */}
      <circle cx="27" cy="53" r="6" fill="#334155" />
      <circle cx="27" cy="53" r="2.8" fill="#CBD5E1" />
      <circle cx="53" cy="53" r="6" fill="#334155" />
      <circle cx="53" cy="53" r="2.8" fill="#CBD5E1" />
    </svg>
  );
}

export function GrabLeafyGreensIcon({ className = "w-14 h-14" }: IconProps) {
  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      <circle cx="40" cy="40" r="36" fill="#D9F2E4" />
      <ellipse cx="40" cy="59" rx="18" ry="3" fill="#B5E2C8" />
      <path d="M40 56C29 56 23 44 27 31C30 22 36 20 40 26C44 20 50 22 53 31C57 44 51 56 40 56Z" fill="#00B14F" />
      <path d="M40 56C33 56 29 46 32 35C35 28 38 28 40 34C42 28 45 28 48 35C51 46 47 56 40 56Z" fill="#34D399" />
      <rect x="37" y="47" width="6" height="10" rx="3" fill="#ECFDF5" />
      <path d="M40 28V52" stroke="#065F46" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function GrabVegetablesIcon({ className = "w-14 h-14" }: IconProps) {
  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      <circle cx="40" cy="40" r="36" fill="#D9F2E4" />
      <ellipse cx="40" cy="59" rx="20" ry="3" fill="#B5E2C8" />
      {/* Eggplant */}
      <path d="M23 48C21 41 25 30 33 28C37 27 39 33 37 42C35 50 27 54 23 48Z" fill="#7C3AED" />
      <path d="M31 28L35 24L37 29Z" fill="#00883B" />
      {/* Tomato */}
      <circle cx="47" cy="45" r="12" fill="#E85B48" />
      <ellipse cx="43" cy="40" rx="3" ry="1.8" transform="rotate(-20 43 40)" fill="#FCA5A5" />
      <path d="M43 34L47 36L51 34L48 31L46 31Z" fill="#00883B" />
    </svg>
  );
}

export function GrabRootCropsIcon({ className = "w-14 h-14" }: IconProps) {
  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      <circle cx="40" cy="40" r="36" fill="#D9F2E4" />
      <ellipse cx="40" cy="60" rx="18" ry="3" fill="#B5E2C8" />
      {/* Carrot Leaves */}
      <path d="M42 26L38 17M42 26L44 16M42 26L49 19" stroke="#00883B" strokeWidth="3" strokeLinecap="round" />
      {/* Carrot Body */}
      <path d="M32 29C35 24 49 24 51 30C53 36 44 55 41 58C38 55 29 35 32 29Z" fill="#F5923E" />
      <line x1="36" y1="35" x2="42" y2="35" stroke="#C2410C" strokeWidth="2" strokeLinecap="round" />
      <line x1="41" y1="42" x2="46" y2="42" stroke="#C2410C" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function GrabFruitsIcon({ className = "w-14 h-14" }: IconProps) {
  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      <circle cx="40" cy="40" r="36" fill="#D9F2E4" />
      <ellipse cx="40" cy="59" rx="19" ry="3" fill="#B5E2C8" />
      {/* Strawberry / Citrus Pair */}
      <circle cx="48" cy="44" r="10" fill="#F59E0B" />
      <path d="M48 34C50 30 54 30 54 33C51 34 49 34 48 34Z" fill="#00883B" />
      <path d="M26 36C26 31 32 29 37 29C42 29 44 34 42 44C40 52 35 56 32 56C29 56 26 45 26 36Z" fill="#E85B48" />
      <path d="M30 29L35 31L40 29L36 25H34Z" fill="#00883B" />
      <circle cx="32" cy="39" r="1.2" fill="#FFF7EB" />
      <circle cx="37" cy="42" r="1.2" fill="#FFF7EB" />
      <circle cx="33" cy="47" r="1.2" fill="#FFF7EB" />
    </svg>
  );
}

export function GrabAromaticsIcon({ className = "w-14 h-14" }: IconProps) {
  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      <circle cx="40" cy="40" r="36" fill="#D9F2E4" />
      <ellipse cx="40" cy="59" rx="19" ry="3" fill="#B5E2C8" />
      {/* Red Onion */}
      <path d="M46 25L48 20L50 25C56 29 59 36 59 44C59 51 53 55 47 55C41 55 36 51 36 44C36 36 40 29 46 25Z" fill="#9D174D" />
      {/* Garlic Bulb */}
      <path d="M29 31L31 26L33 31C37 34 40 40 40 46C40 52 36 55 31 55C26 55 22 52 22 46C22 40 25 34 29 31Z" fill="#FFF7EB" />
      <path d="M31 31V55" stroke="#E5D5B7" strokeWidth="1.5" />
    </svg>
  );
}

export function GrabFarmStallIcon({ className = "w-14 h-14" }: IconProps) {
  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      <circle cx="40" cy="40" r="36" fill="#D9F2E4" />
      <ellipse cx="40" cy="60" rx="22" ry="3.5" fill="#B5E2C8" />
      <rect x="22" y="34" width="36" height="23" rx="2" fill="#FFF7EB" />
      <path d="M18 35L23 24H57L62 35H18Z" fill="#00B14F" />
      <rect x="25" y="24" width="7" height="11" fill="#00883B" />
      <rect x="39" y="24" width="7" height="11" fill="#00883B" />
      <rect x="52" y="24" width="6" height="11" fill="#00883B" />
      <rect x="27" y="42" width="26" height="7" rx="1.5" fill="#F5923E" />
    </svg>
  );
}

export function GrabCategoryIcon({
  category,
  className = "w-14 h-14",
}: {
  category: string;
  className?: string;
}) {
  switch (category) {
    case "Leafy Greens":
      return <GrabLeafyGreensIcon className={className} />;
    case "Vegetables":
      return <GrabVegetablesIcon className={className} />;
    case "Root Crops":
      return <GrabRootCropsIcon className={className} />;
    case "Fruits":
      return <GrabFruitsIcon className={className} />;
    case "Spices & Aromatics":
      return <GrabAromaticsIcon className={className} />;
    case "Value Bundles":
      return <GrabMealPlateIcon className={className} />;
    default:
      return <GrabHarvestBasketIcon className={className} />;
  }
}
