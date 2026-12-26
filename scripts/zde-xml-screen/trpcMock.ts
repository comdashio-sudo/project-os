// The screen's server, made up: the try-out month as the engine answered it (view.json, from scripts/zatca-sample.ts). Nothing leaves the page.
import { useState } from "react";
import sampleView from "./view.json";
import noticesView from "./view-notices.json";
// ?view=notices: a made-up month that raises the three notices (scripts/zatca-notices-sample.mts)
const view = new URLSearchParams(location.search).get("view") === "notices" ? noticesView : sampleView;
export const trpc = {
  zeroDataEntry: { xmlMonth: { useMutation: () => ({ data: undefined, isPending: false, isError: false, mutate: () => undefined }) }, xmlSampleMonth: { useMutation: () => {
    const [data, setData] = useState<unknown>(undefined); const [isPending, setPending] = useState(false);
    return { data, isPending, isError: false, mutate: () => { setPending(true); setTimeout(() => { setData(view); setPending(false); }, 150); } };
  } } },
};
