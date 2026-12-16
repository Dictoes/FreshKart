"use client";

import { useState } from "react";
import { FALLBACK_PRODUCE_IMAGE } from "@/lib/produce-images";

export function ProduceImage({
  src,
  alt,
  className = "",
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [imgSrc, setImgSrc] = useState(src || FALLBACK_PRODUCE_IMAGE);

  return (
    <img
      src={imgSrc}
      alt={alt}
      loading="lazy"
      onError={() => {
        if (imgSrc !== FALLBACK_PRODUCE_IMAGE) {
          setImgSrc(FALLBACK_PRODUCE_IMAGE);
        }
      }}
      className={className}
    />
  );
}
