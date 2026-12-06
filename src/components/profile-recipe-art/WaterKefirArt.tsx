export default function WaterKefirArt({ ingredient }: { ingredient: string }) {
  const name = ingredient.trim().toLowerCase();

  return (
    <svg className="profile-recipe-art" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      {name === "water" ? (
        <g>
          <ellipse cx="30" cy="55" rx="22" ry="4" fill="#42697a" opacity=".15" />
          <path d="M42 20h6a9 9 0 0 1 9 9v3c0 8-7 12-15 12" fill="none" stroke="#88afb9" strokeWidth="6" />
          <path d="M44 19h4a9 9 0 0 1 8 8" fill="none" stroke="#e8f7f8" strokeWidth="2" strokeLinecap="round" />
          <path d="M10 15l7 10v23c0 5 5 7 14 7s14-2 14-7V15Z" fill="#eefaff" fillOpacity=".85" stroke="#7ea6b4" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M19 31q12 4 24 0v16c0 4-4 6-12 6s-12-2-12-6Z" fill="#89c8e0" />
          <ellipse cx="31" cy="31" rx="12" ry="3" fill="#bce6f2" />
          <ellipse cx="27.5" cy="15" rx="17.5" ry="5" fill="#ddf0f3" stroke="#7ea6b4" strokeWidth="1.5" />
          <path d="M23 27v18m1 4 3 1" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity=".85" />
        </g>
      ) : name === "sugar" ? (
        <g>
          <ellipse cx="32" cy="52" rx="22" ry="5" fill="#80612b" opacity=".12" />
          <path d="m10 30 18-9 19 9-18 10Z" fill="#fffdf3" />
          <path d="m10 30 19 10v17L10 47Z" fill="#f3e8cd" />
          <path d="m29 40 18-10v17L29 57Z" fill="#d9cba9" />
          <path d="m25 15 15-8 17 9-16 8Z" fill="#fffef9" />
          <path d="m25 15 16 9v17l-16-9Z" fill="#fff4da" />
          <path d="m41 24 16-8v17l-16 8Z" fill="#e2d3b0" />
          <g fill="#bba879" opacity=".55">
            <circle cx="16" cy="37" r=".8" />
            <circle cx="21" cy="44" r=".8" />
            <circle cx="34" cy="29" r=".7" />
            <circle cx="48" cy="29" r=".7" />
          </g>
        </g>
      ) : (
        <g>
          <ellipse cx="32" cy="51" rx="23" ry="5" fill="#596b65" opacity=".14" />
          <ellipse cx="32" cy="33" rx="23" ry="9" fill="#e6f4f3" fillOpacity=".8" stroke="#91aaa9" strokeWidth="1.5" />
          <g fill="#f5d894" fillOpacity=".8" stroke="#bd975b" strokeWidth="1.2" strokeLinejoin="round">
            <path d="m15 32 3-8 8-2 5 6-3 9-8 1Z" />
            <path d="m25 24 4-8 9 1 5 7-5 8-9-1Z" />
            <path d="m36 30 6-7 8 2 3 7-6 7-8-1Z" />
            <path d="m24 35 6-8 8 1 3 8-6 6-8-1Z" />
          </g>
          <path d="m19 29 3-3 4 1m4-5 4-2 4 2m4 8 3-3 4 2m-20 5 4-3 4 2" fill="none" stroke="#fff9df" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M9 33c3 7 43 7 46 0-2 13-9 20-23 20S11 46 9 33Z" fill="#ebf8f6" fillOpacity=".5" stroke="#91aaa9" strokeWidth="1.5" />
          <path d="M12 37c7 5 32 6 40 0M18 45q3 3 8 4" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}
