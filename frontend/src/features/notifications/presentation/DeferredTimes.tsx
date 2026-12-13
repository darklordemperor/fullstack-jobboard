import {useJobBoardText,useJobSearchLanguage} from "@/infrastructure/localization/JobSearchLanguageProvider";

type Attempt = {resume_at:string; failed_at:string|null; processed_at:string|null; outcome:string};

export function DeferredTimes({item}:{item:Attempt}) {
  const t=useJobBoardText();
  const lang=useJobSearchLanguage();
  const formatter=new Intl.DateTimeFormat(lang==="th"?"th-TH":"en-GB",{
    timeZone:"Asia/Bangkok",dateStyle:"medium",timeStyle:"medium",hourCycle:"h23"
  });
  function stamp(label:string,value:string|null) {
    if (!value) return null;
    const instant=new Date(value.replace(" ","T")+"Z");
    return <span className="block">{t(label)} · <time dateTime={instant.toISOString()}>{formatter.format(instant)}</time></span>;
  }
  return <>
    {stamp("Scheduled",item.resume_at)}
    {stamp("Last failure",item.failed_at)}
    {stamp(item.outcome==="suppressed"?"Suppressed at":"Processed at",item.processed_at)}
  </>;
}
