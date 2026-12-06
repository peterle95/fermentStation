export default function KimchiArt({ ingredient }: { ingredient: string }) {
  const name = ingredient.toLowerCase();

  return (
    <svg className="profile-recipe-art" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      {name === "salt" ? (
        <g>
          <ellipse cx="32" cy="50" rx="22" ry="5" fill="#655c59" opacity=".14" />
          <path d="M8 36h48c-3 11-11 16-24 16S11 47 8 36Z" fill="#9ea8ba" />
          <path d="M8 36h42c-3 8-11 13-21 13S11 44 8 36Z" fill="#c6cedb" />
          <ellipse cx="32" cy="36" rx="23" ry="9" fill="#aab5c8" stroke="#edf0f7" strokeWidth="2" />
          <path d="m13 34 8-10 10 5 5 10-13 3Zm12-7 6-13 11 4 4 12-10 6Zm12 8 8-11 8 7-2 8-10 3Z" fill="#dddbe3" />
          <path d="m13 34 8-10 10 5-9 5Zm12-7 6-13 11 4-6 10Zm12 8 8-11 8 7-9 5Z" fill="#fffdf8" />
          <path d="m22 34 9-5 5 10-13 3Zm14-6 6-10 4 12-10 6Zm8 8 9-5-2 8-10 3Z" fill="#b9c3d5" />
          <path d="M12 40c8 7 28 8 40 1" fill="none" stroke="#f8f9fd" strokeWidth="1.5" strokeLinecap="round" />
        </g>
      ) : name === "vegetable weight" ? (
        <g>
          <ellipse cx="32" cy="54" rx="20" ry="4" fill="#325721" opacity=".14" />
          <path d="M25 51C9 44 8 33 11 27c-4-6 0-12 5-11 0-6 7-9 12-6 3-5 11-5 14 0 6-2 12 3 11 8 5 3 6 10 2 14 2 7-6 16-17 20Z" fill="#548044" />
          <path d="M28 52C15 45 12 32 17 26c-2-5 4-10 9-8 0-6 6-9 11-5 5-3 11 0 11 5 5 2 7 7 4 11 2 6-3 17-14 23Z" fill="#8caf57" />
          <path d="M27 51C18 44 14 35 17 29c4 0 8 7 13 13-3-10-4-19-1-24 5 1 5 14 6 24 2-8 6-15 12-17 2 8-2 19-9 27-4 3-7 2-11-1Z" fill="#e1e9b9" />
          <path d="M28 53C23 47 19 39 19 35c4 2 8 10 12 14-1-8-2-16 0-21 3 5 2 13 3 21 3-5 5-12 11-16-2 9-5 16-9 21-2 2-5 1-8-1Z" fill="#fff9dc" />
          <path d="M18 22c1-3 4-4 7-3m15-3c3-1 6 1 7 4" fill="none" stroke="#b6ce72" strokeWidth="2" strokeLinecap="round" />
        </g>
      ) : (
        <g>
          <ellipse cx="32" cy="55" rx="21" ry="4" fill="#66483c" opacity=".15" />
          <path d="M19 15h26v6l5 8v20c0 6-7 8-18 8s-18-2-18-8V29l5-8Z" fill="#fdf1dd" stroke="#ae9384" strokeWidth="1.5" />
          <path d="M17 31c8-5 22-5 30 0v17c0 4-5 6-15 6s-15-2-15-6Z" fill="#c14d37" />
          <ellipse cx="32" cy="31" rx="15" ry="4" fill="#f18a55" />
          <path d="m22 36 7-2 5 5-4 5-8-3Zm13 8 7-6 3 3-1 6-8 3Zm-12 3 6-2 4 5-6 1Z" fill="#f29a61" />
          <path d="M20 28v18" stroke="#fff9ee" strokeWidth="3" strokeLinecap="round" opacity=".8" />
          <rect x="17" y="9" width="30" height="9" rx="3" fill="#9c5744" />
          <path d="M20 12h24" stroke="#e9a485" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}
