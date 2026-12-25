import { useEffect } from "react";

// The collections agent works in the browser now (client/public/tools/collections, 2026-12-25): it asks about what a sheet doesn't settle and shows no figure
// before the person confirms what was read. This address stays for whoever has it and for the try-out page's «open» button (screenPath): it hands over with a
// full navigation, since the agent is a plain page of the site and not a route of the app. The account, the number and the week are checked there and on the
// server (collections.access, collections.start); while the tool is closed, ClosedTry has already sent the visitor to its form (App.tsx closedOr).
export const COLLECTIONS_TOOL = "/tools/collections/index.html";
export default function CollectionsTry() {
  useEffect(() => { window.location.replace(COLLECTIONS_TOOL); }, []);
  return null;
}
