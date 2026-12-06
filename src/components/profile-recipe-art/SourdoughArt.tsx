export default function SourdoughArt({ ingredient }: { ingredient: string }) {
  const name = ingredient.trim().toLowerCase();

  return (
    <svg className="profile-recipe-art" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      {name === "flour" ? (
        <g>
          <ellipse cx="32" cy="55" rx="22" ry="4" fill="#80612b" opacity=".16" />
          <path d="M17 17q15-9 30 0l6 32q1 7-21 7T11 49Z" fill="#b88756" />
          <path d="M17 17q15 5 30 0l-4 32q-1 5-15 5t-16-5Z" fill="#d7a773" />
          <ellipse cx="32" cy="17" rx="16" ry="6" fill="#95643d" />
          <path d="M18 18q3-4 8-5 5-7 12-1 6 1 8 6-14 6-28 0Z" fill="#fff3db" />
          <path d="M16 19q16 7 32 0l-2 6q-15 5-31-1Z" fill="#ecc797" />
          <path d="m18 30-3 15m6 5q6 2 13 1" fill="none" stroke="#f8d7ac" strokeWidth="2.5" strokeLinecap="round" />
          <path d="m45 29 4 18m-10 5 7-3" fill="none" stroke="#9e7048" strokeWidth="2" strokeLinecap="round" />
        </g>
      ) : name === "water" ? (
        <g>
          <ellipse cx="32" cy="55" rx="19" ry="4" fill="#42697a" opacity=".15" />
          <path d="M32 6c-4 9-19 21-19 33a19 17 0 0 0 38 0C51 27 36 15 32 6Z" fill="#4794b8" />
          <path d="M32 8c-5 11-17 20-17 31 0 11 12 16 21 11 12-7 8-20 1-32Z" fill="#82c5df" />
          <path d="M26 24c-4 5-7 10-7 15m2 5 2 2" fill="none" stroke="#e8faff" strokeWidth="3" strokeLinecap="round" />
        </g>
      ) : (
        <g>
          <ellipse cx="32" cy="56" rx="21" ry="4" fill="#596b65" opacity=".16" />
          <path d="M20 13h24v7c0 5 6 6 6 13v15q0 8-18 8t-18-8V33c0-7 6-8 6-13Z" fill="#eaf7f5" stroke="#88a8a5" strokeWidth="1.5" />
          <path d="M18 33h28v14q0 6-14 6t-14-6Z" fill="#d1ad81" />
          <path d="M18 33h23v13q0 5-12 5-11 0-11-4Z" fill="#e6c9a1" />
          <ellipse cx="32" cy="33" rx="14" ry="3.5" fill="#f3dec0" />
          <rect x="18" y="7" width="28" height="9" rx="3" fill="#9db9b3" />
          <path d="M22 9h20" stroke="#d7e8e4" strokeWidth="2" strokeLinecap="round" />
          <g fill="#f8e7cb" stroke="#bc976c" strokeWidth="1">
            <circle cx="29" cy="42" r="2.7" />
            <circle cx="38" cy="39" r="1.9" />
            <circle cx="36" cy="48" r="2" />
          </g>
          <path d="M21 27q-3 3-3 8v9" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity=".85" />
        </g>
      )}
    </svg>
  );
}
