export default function VegetableBrineArt({ ingredient }: { ingredient: string }) {
  const name = ingredient.toLowerCase();

  return (
    <svg className="profile-recipe-art" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      {name === "salt" ? (
        <>
          <ellipse cx="32" cy="50" rx="26" ry="5" fill="#806b46" opacity=".16" />
          <path d="M7 48c5-5 8-11 13-13 6-2 7-10 13-10 5 0 8 8 13 10s7 8 11 13c-5 7-44 7-50 0Z" fill="#e1d7c1" />
          <path d="M7 48c5-5 8-11 13-13 6-2 7-10 13-10 5 0 8 8 13 10 4 2 6 6 8 9-12 5-28 7-47 4Z" fill="#fff9eb" />
          <path d="m23 29 8-7 10 5-8 7Zm-8 10 7-4 8 4-7 5Zm20 1 7-5 8 4-8 5Z" fill="#fffefa" />
          <path d="m23 29 10 5 8-7-1 8-7 5-10-5Zm-8 10 8 5 7-5-1 5-6 4-8-4Zm20 1 7 4 8-5-1 6-7 4-7-4Z" fill="#d2c5ab" />
          <path d="m23 29 10 5v6l-10-5Zm-8 10 8 5v4l-8-4Zm20 1 7 4v5l-7-4Z" fill="#eee5d3" />
        </>
      ) : name === "water volume" ? (
        <>
          <ellipse cx="29" cy="55" rx="21" ry="4" fill="#456d78" opacity=".15" />
          <path d="M43 20h6a8 8 0 0 1 8 8v7c0 6-5 10-12 10v-5c4 0 7-2 7-6v-6a3 3 0 0 0-3-3h-6Z" fill="#e4f0f3" stroke="#80a1ab" strokeWidth="1.5" />
          <path d="M10 13h31a4 4 0 0 1 4 4v33c0 6-30 6-30 0V24Z" fill="#f3fbfc" stroke="#80a1ab" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M17 33q12 4 26 0v16c0 4-26 4-26 0Z" fill="#8fc8df" />
          <ellipse cx="30" cy="33" rx="13" ry="3" fill="#bce6f2" />
          <path d="M39 37v11q-5 3-14 2" fill="none" stroke="#6eaec7" strokeWidth="2" strokeLinecap="round" />
          <path d="M20 22v23m-6-29h25" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
        </>
      ) : (
        <>
          <ellipse cx="32" cy="56" rx="21" ry="4" fill="#586b4b" opacity=".17" />
          <path d="M18 14h28v6l4 5v25c0 7-36 7-36 0V25l4-5Z" fill="#f6fbf3" stroke="#8da494" strokeWidth="1.5" />
          <path d="M16 28q16 4 32 0v21c0 5-32 5-32 0Z" fill="#e5ce89" />
          <ellipse cx="32" cy="28" rx="16" ry="3" fill="#f3e5b3" />
          <path d="M33 35a4 4 0 0 1 5-3l1 14a3 3 0 0 1-3 3l-5-1Z" fill="#759849" />
          <path d="M24 33c3-2 8 0 8 3l-5 14c-1 2-3 1-3-1l-2-12c0-2 0-3 2-4Z" fill="#d9773e" />
          <path d="m24 37 4 1m-4 5 3 1" stroke="#ffb365" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="40" cy="44" r="6" fill="#65884a" />
          <circle cx="40" cy="44" r="4" fill="#c0cf77" />
          <path d="M19 26v20" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity=".8" />
          <rect x="16" y="9" width="32" height="9" rx="3" fill="#a5b88d" stroke="#738e72" strokeWidth="1.5" />
          <path d="M20 12h24" stroke="#dce8c9" strokeWidth="2" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}
