export default function MilkKefirArt({ ingredient }: { ingredient: string }) {
  const name = ingredient.trim().toLowerCase();

  return (
    <svg className="profile-recipe-art" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      {name === "kefir grains" ? (
        <g>
          <ellipse cx="32" cy="53" rx="23" ry="5" fill="#46675f" opacity=".16" />
          <ellipse cx="32" cy="35" rx="24" ry="9" fill="#8bb3a6" stroke="#528478" strokeWidth="1.5" />
          <g stroke="#c4a673" strokeWidth="1.4" strokeLinejoin="round">
            <path d="M22 30c-4-3-2-8 2-9-1-5 5-8 9-5 4-4 10-1 10 4 5 1 6 7 2 10l-8 7-14-2Z" fill="#fff3d4" />
            <path d="M14 37c-4-2-4-7 0-9 0-5 6-7 9-4 4-3 9 0 9 4 5 3 2 9-2 11l-11 2Z" fill="#f3e2b9" />
            <path d="M31 38c-2-4 0-8 5-8 0-4 5-6 8-3 4-2 8 1 8 5 4 3 1 7-3 8l-11 2Z" fill="#f9e9c4" />
          </g>
          <path d="M26 21q2-3 5-2m4 0q3-2 5 1M15 31q2-3 5-2m2-2q3-2 5 1m10 6q2-3 5-2m2-2q3-1 4 2" fill="none" stroke="#fffdf3" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M8 35c4 8 44 8 48 0-3 14-10 20-24 20S11 49 8 35Z" fill="#74a99b" stroke="#528478" strokeWidth="1.5" />
          <path d="M12 40c8 5 29 6 40 0M18 46q4 4 10 5" fill="none" stroke="#d7eee4" strokeWidth="2" strokeLinecap="round" />
        </g>
      ) : name === "milk volume" ? (
        <g>
          <ellipse cx="32" cy="55" rx="22" ry="4" fill="#42697a" opacity=".15" />
          <path d="M41 21h7a9 9 0 0 1 9 9c0 8-6 13-16 14" fill="none" stroke="#849da6" strokeWidth="7" />
          <path d="M45 20h3a9 9 0 0 1 9 9" fill="none" stroke="#f8fcff" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M9 16l9 9-3 21c-1 6 5 9 16 9 10 0 16-3 15-9l-3-23 2-7Z" fill="#fffef7" stroke="#819da7" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M39 22h4l3 24c1 6-5 9-15 9-7 0-12-1-14-4 13 3 24-1 24-7Z" fill="#d8e6e8" />
          <ellipse cx="27" cy="16" rx="18" ry="5" fill="#c5d6dc" stroke="#819da7" strokeWidth="1.5" />
          <path d="M14 18c5-4 22-4 27 0-5 4-22 4-27 0Z" fill="#fffdf1" />
          <path d="m23 28-2 16q0 3 3 4" fill="none" stroke="#dce8e7" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      ) : (
        <g>
          <ellipse cx="32" cy="56" rx="21" ry="4" fill="#596b65" opacity=".15" />
          <path d="M20 15h24v7l5 8v22c0 5-34 5-34 0V30l5-8Z" fill="#e1efec" stroke="#7b9b97" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M18 33h28v17c0 4-28 4-28 0Z" fill="#f6e8c8" />
          <ellipse cx="32" cy="33" rx="14" ry="3" fill="#fff7e2" />
          <path d="M43 37v11q0 3-10 4" fill="none" stroke="#dec99f" strokeWidth="2" strokeLinecap="round" />
          <path d="M21 29v17" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
          <g fill="#e5d1a5">
            <circle cx="29" cy="45" r="2" />
            <circle cx="36" cy="40" r="1.5" />
            <circle cx="36" cy="48" r="1.5" />
          </g>
          <path d="M19 11q2-6 13-6t13 6l3 9-7 3-7-2-8 2-10-3Z" fill="#e3c6a9" stroke="#9e7a5e" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M22 11q10-6 20 0m-21 6 2 3m17-3 2 3" fill="none" stroke="#fff1d9" strokeWidth="2" strokeLinecap="round" />
          <path d="M18 16q14 4 28 0" fill="none" stroke="#9d775b" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}
