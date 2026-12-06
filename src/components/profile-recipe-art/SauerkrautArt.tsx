export default function SauerkrautArt({ ingredient }: { ingredient: string }) {
  const name = ingredient.trim().toLowerCase();

  return (
    <svg className="profile-recipe-art" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <ellipse cx="32" cy="54" rx="22" ry="4" fill="#43543b" opacity=".16" />
      {name === "salt" ? (
        <>
          <path d="M32 30 49 12c4-5 11 0 7 5L39 37Z" fill="#9e6843" />
          <path d="m38 28 13-14c1-1 2-1 3 0" fill="none" stroke="#e9b27c" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M8 36c1-7 11-13 22-12 9 1 14 6 12 12-4 9-14 17-25 16C8 51 4 44 8 36Z" fill="#975c3d" />
          <path d="M8 37c2-7 13-12 22-11 7 1 11 4 9 9-4 7-14 13-23 13-7-1-11-5-8-11Z" fill="#d79d61" />
          <path d="m10 38 6-7 5 1 5-6 6 2 5 6-6 7-9 4-9-1Z" fill="#eee7da" />
          <path d="m11 37 6-6 5 2 4-7 6 2 4 5-8 1-3 5-8-2-4 4Z" fill="#fffdf7" />
          <path d="m17 37 5-4 3 6-4 4Zm11-3 4-6 4 5-4 5Z" fill="#d0cbc3" />
          <path d="m42 45 4-4 5 2-1 6-5 1Zm10 5 3-3 4 2-1 4-4 1Z" fill="#fffdf7" stroke="#b1a99e" strokeWidth="1.3" strokeLinejoin="round" />
        </>
      ) : name === "cabbage weight" ? (
        <>
          <path d="M6 33C5 19 16 9 32 9c16 0 27 9 27 24s-13 22-27 22S7 47 6 33Z" fill="#386749" />
          <path d="M8 27c4-12 16-18 29-16C24 17 17 27 18 42 11 40 7 35 8 27Z" fill="#699352" />
          <path d="M15 31c0-11 10-20 23-19 12 1 19 9 18 21-1 12-11 20-23 19-11-1-18-9-18-21Z" fill="#b9cf83" />
          <path d="M19 30c1-9 9-15 19-15 11 1 17 8 15 18-1 10-10 16-20 15-8-1-15-8-14-18Z" fill="#e2e8ad" />
          <path d="M33 46c-1-7 3-11 4-17 1 6 4 11 4 16-2 2-5 3-8 1Z" fill="#fff8d8" />
          <path d="M32 45c-8-4-12-10-10-16 3-10 17-13 24-7 8 7 3 18-5 22M33 40c-5-4-7-7-5-12 3-5 11-6 15-2 4 4 2 9-2 13M34 34c-2-3-1-6 3-6 4 0 5 3 3 6" fill="none" stroke="#91af63" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M20 24c3-5 8-8 14-9M9 33c1 6 4 10 8 13" fill="none" stroke="#f4f4c9" strokeWidth="2" strokeLinecap="round" opacity=".75" />
        </>
      ) : (
        <>
          <path d="M20 15h24v5l5 6v22c0 5-5 7-17 7s-17-2-17-7V26l5-6Z" fill="#d9e8dc" stroke="#638176" strokeWidth="1.8" />
          <path d="M18 29c7-4 20 2 28-1v20c0 3-5 4-14 4s-14-1-14-4Z" fill="#a2af61" />
          <path d="M20 34c6 4 10-5 16-2l6 3m-20 7c7-6 10 3 18-2l4-2m-21 10c6 1 9-5 17-2" fill="none" stroke="#eee5a6" strokeWidth="3" strokeLinecap="round" />
          <path d="M26 32c3 0 4 2 6 4m3 8c3-1 5 1 8 2m-20-6 3-2" fill="none" stroke="#6e803c" strokeWidth="1.7" strokeLinecap="round" />
          <path d="M20 27v18m22 3v1" fill="none" stroke="#fffdf0" strokeWidth="2.6" strokeLinecap="round" opacity=".85" />
          <path d="M19 9h26a2 2 0 0 1 2 2v7H17v-7a2 2 0 0 1 2-2Z" fill="#a96948" />
          <path d="M19 10h26v3H19Z" fill="#d99c67" />
          <path d="M22 14v2m5-2v2m5-2v2m5-2v2m5-2v2" stroke="#e6b487" strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}
