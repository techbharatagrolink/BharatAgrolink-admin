"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";

function Keyed(props) {
  const searchParams = useSearchParams();
  return <form key={searchParams.toString()} {...props} />;
}

/**
 * A page's own GET filter form (not the shared list filters). Its inputs keep what was typed, so when the URL
 * changes on the same page (Clear / Reset, a link, back) the form is rebuilt and shows the URL's filters again;
 * otherwise Clear emptied the URL but the boxes still showed the old search, selects and dates.
 */
export function FilterForm(props) {
  return (
    <Suspense fallback={<form {...props} />}>
      <Keyed {...props} />
    </Suspense>
  );
}
