/** Part of a subject's courses: those of a year of study. */
export type YearOfStudy = 1 | 2 | 3 | 4 | "grad";

export interface Search {
  termId: string;
  subject: string;
  /** One course number, or all. */
  number?: string;
  /** Only sections taught online, which the site finds as a location. */
  online: boolean;
  year?: YearOfStudy;
}

/** What the site keeps between requests of a session. */
export interface PageState {
  icsid: string;
  language: string;
  stateNumber: string;
}

const checkbox = (name: string, on: boolean): Record<string, string> => ({
  [`UO_PUB_SRCH_WRK_${name}$chk$0`]: on ? "Y" : "N",
  ...(on ? { [`UO_PUB_SRCH_WRK_${name}$0`]: "Y" } : {}),
});

/** Everything the browser sends for a search, in its order. */
export function searchBody(state: PageState, search: Search): string {
  const { online, year } = search;
  return new URLSearchParams({
    ICType: "Panel",
    ICElementNum: "0",
    ICStateNum: state.stateNumber,
    ICAction: "CLASS_SRCH_WRK2_SSR_PB_CLASS_SRCH",
    ICModelCancel: "0",
    ICXPos: "0",
    ICYPos: "0",
    ResponsetoDiffFrame: "-1",
    TargetFrameName: "None",
    FacetPath: "None",
    PrmtTbl: "",
    PrmtTbl_fn: "",
    PrmtTbl_fv: "",
    TA_SkipFldNms: "",
    ICFocus: "",
    ICSaveWarningFilter: "0",
    ICChanged: "-1",
    ICSkipPending: "0",
    ICAutoSave: "0",
    ICResubmit: "0",
    ICSID: state.icsid,
    ICActionPrompt: "false",
    ICTypeAheadID: "",
    ICBcDomData: "",
    ICPanelName: "",
    ICFind: "",
    ICAddCount: "",
    ICAppClsData: "",
    "#ICDataLang": state.language,
    CLASS_SRCH_WRK2_STRM$35$: search.termId,
    SSR_CLSRCH_WRK_SUBJECT$0: search.subject,
    SSR_CLSRCH_WRK_SSR_EXACT_MATCH1$0: "E",
    SSR_CLSRCH_WRK_CATALOG_NBR$0: search.number ?? "",
    SSR_CLSRCH_WRK_ACAD_CAREER$0: "",
    SSR_CLSRCH_WRK_SSR_OPEN_ONLY$chk$0: "N",
    SSR_CLSRCH_WRK_SSR_OPEN_ONLY$0: "N",
    UO_PUB_SRCH_WRK_ACAD_GROUP$0: "",
    SSR_CLSRCH_WRK_DESCR$0: "",
    UO_PUB_SRCH_WRK_UO_LNG_FR$chk$0: "N",
    UO_PUB_SRCH_WRK_UO_LNG_EN$chk$0: "N",
    UO_PUB_SRCH_WRK_UO_LNG_OT$chk$0: "N",
    UO_PUB_SRCH_WRK_UO_LNG_BI$chk$0: "N",
    ...checkbox("SSR_RPTCK_OPT_01", year === 1),
    ...checkbox("SSR_RPTCK_OPT_02", year === 2),
    ...checkbox("SSR_RPTCK_OPT_03", year === 3),
    ...checkbox("SSR_RPTCK_OPT_04", year === 4),
    ...checkbox("GRADUATED_TBL_CD", year === "grad"),
    SSR_CLSRCH_WRK_SSR_START_TIME_OPR$0: "GE",
    SSR_CLSRCH_WRK_MEETING_TIME_START$0: "",
    SSR_CLSRCH_WRK_SSR_END_TIME_OPR$0: "LE",
    SSR_CLSRCH_WRK_MEETING_TIME_END$0: "",
    SSR_CLSRCH_WRK_INCLUDE_CLASS_DAYS$0: "I",
    SSR_CLSRCH_WRK_MON$chk$0: "",
    SSR_CLSRCH_WRK_TUES$chk$0: "",
    SSR_CLSRCH_WRK_WED$chk$0: "",
    SSR_CLSRCH_WRK_THURS$chk$0: "",
    SSR_CLSRCH_WRK_FRI$chk$0: "",
    SSR_CLSRCH_WRK_SAT$chk$0: "",
    SSR_CLSRCH_WRK_SUN$chk$0: "",
    SSR_CLSRCH_WRK_SSR_EXACT_MATCH2$0: "B",
    SSR_CLSRCH_WRK_LAST_NAME$0: "",
    SSR_CLSRCH_WRK_SSR_COMPONENT$0: "",
    SSR_CLSRCH_WRK_SESSION_CODE$0: "",
    SSR_CLSRCH_WRK_INSTRUCTION_MODE$0: "",
    SSR_CLSRCH_WRK_LOCATION$0: online ? "ZZVIRTL" : "",
    UO_PUB_SRCH_WRK_UO_ONLINE_COURSES$chk$0: "N",
    UO_PUB_SRCH_WRK_UO_AUDITOR_PERMITD$chk$0: "N",
    UO_PUB_SRCH_WRK_UO_UOTTA_CARLETON$chk$0: "N",
  }).toString();
}
