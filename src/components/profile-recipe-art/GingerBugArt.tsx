export default function GingerBugArt({ ingredient }: { ingredient: string }) {
  const name = ingredient.trim().toLowerCase();

  return (
    <svg className="profile-recipe-art" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      {name === "sugar" ? (
        <g>
          <ellipse cx="32" cy="54" rx="23" ry="5" fill="#80612b" opacity=".14" />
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
      ) : name === "water" ? (
        <g>
          <ellipse cx="30" cy="55" rx="22" ry="4" fill="#42697a" opacity=".15" />
          <path d="M42 20h6a9 9 0 0 1 9 9v3c0 8-7 12-15 12" fill="none" stroke="#88afb9" strokeWidth="6" />
          <path d="M44 19h4a9 9 0 0 1 8 8" fill="none" stroke="#e8f7f8" strokeWidth="2" strokeLinecap="round" />
          <path d="M10 15l7 10v23c0 5 5 7 14 7s14-2 14-7V15Z" fill="#eefaff" stroke="#7ea6b4" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M19 31q12 4 24 0v16c0 4-4 6-12 6s-12-2-12-6Z" fill="#89c8e0" />
          <ellipse cx="31" cy="31" rx="12" ry="3" fill="#bce6f2" />
          <ellipse cx="27.5" cy="15" rx="17.5" ry="5" fill="#ddf0f3" stroke="#7ea6b4" strokeWidth="1.5" />
          <path d="M23 27v18m1 4 3 1" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      ) : (
        <g>
          <ellipse cx="32" cy="52" rx="24" ry="5" fill="#775031" opacity=".17" />
          <path d="M12 32c-5-4-7-10-3-13 3-3 7-2 11 2l5 4 5-2-3-6c-3-6 0-10 5-10 4 0 7 4 9 8l3 6c5-2 10-1 13 3 4 6 0 12-6 14l-11 3-1 6c-1 6-6 9-11 6-4-2-4-7-3-12l-7 3c-6 2-11-1-11-5 0-3 2-5 5-7Z" fill="#c58655" stroke="#a16b47" strokeWidth="1.5" />
          <path d="M9 39c4 3 9 1 15-2l9-4c6-3 12-1 19-5l4-3c3 6 0 10-6 12l-11 3-2 7c-1 5-5 7-8 5-3-2-3-6-2-11l-9 3c-5 1-8-1-9-5Z" fill="#ab714d" />
          <path d="M12 21c3-2 7 3 10 5m9-15c2-1 6 3 8 9M12 36c6-4 12-4 20-9 5-3 8-2 11-2" fill="none" stroke="#efd0a0" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M17 25q-2 2-2 4m20-13q-2 0-4 2m4 22q-2 0-4-1" fill="none" stroke="#965f41" strokeWidth="1.5" strokeLinecap="round" />
          <ellipse cx="52" cy="29" rx="6.5" ry="8.5" transform="rotate(22 52 29)" fill="#f8d77f" stroke="#a16b47" strokeWidth="1.5" />
          <path d="M50 25q3-4 6-1m-6 9 3-5" fill="none" stroke="#fff0b0" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}
