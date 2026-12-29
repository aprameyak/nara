"use strict";
const reports = (() => {
  const severity = value => {
    const s = String(value || "").toLowerCase();
    return ({error:"high",warning:"medium",note:"low",moderate:"medium"})[s] ||
      (["critical","high","medium","low"].includes(s) ? s : "unknown");
  };
  const text = x => typeof x === "string" ? x.slice(0,4000) : "";
  function parse(data) {
    const items = [];
    const add = (id, component, location, level, summary, fix, source, snippet = "") => {
      if (items.length >= 10000) throw Error("Limit each report to 10,000 findings.");
      items.push({id:text(id)||"Unclassified",component:text(component)||"Unassigned",
        location:text(location),severity:severity(level),summary:text(summary),fix:text(fix),
        source:text(source),snippet:text(snippet)});
    };
    if (Array.isArray(data.runs)) {
      for (const run of data.runs) {
        const driver = run.tool?.driver;
        const rules = new Map((driver?.rules || []).map(r => [r.id,r]));
        for (const r of run.results || []) {
          if (r.kind === "pass" || r.kind === "notApplicable" || r.baselineState === "absent") continue;
          const rule = rules.get(r.ruleId);
          const loc = r.locations?.[0]?.physicalLocation;
          const path = loc?.artifactLocation?.uri;
          const line = loc?.region?.startLine;
          add(r.ruleId,path,line ? "Line "+line : "",r.level || rule?.defaultConfiguration?.level,
            r.message?.text || r.message?.markdown,rule?.help?.text || rule?.help?.markdown,
            driver?.name || "SARIF",loc?.region?.snippet?.text);
        }
      }
    } else if (Array.isArray(data.Results)) {
      for (const result of data.Results) {
        for (const v of result.Vulnerabilities || []) {
          add(v.VulnerabilityID,v.PkgName,result.Target,v.Severity,v.Title || v.Description,
            v.FixedVersion ? "Review upgrade from "+text(v.InstalledVersion)+" to "+text(v.FixedVersion) : "",
            "Trivy · "+text(result.Type));
        }
        for (const m of result.Misconfigurations || []) {
          if (m.Status && m.Status !== "FAIL") continue;
          add(m.ID,result.Target,m.Type,m.Severity,m.Message || m.Title,m.Resolution,"Trivy · configuration");
        }
      }
    } else if (data.auditReportVersion === 2 && data.vulnerabilities) {
      for (const [name,v] of Object.entries(data.vulnerabilities)) {
        const affected = (v.nodes || []).filter(n=>typeof n==="string").join(", ");
        const fix = v.fixAvailable;
        const titles = (v.via || []).map(x=>typeof x==="string"?"Via "+x:text(x.title)).join(" · ");
        add(name,name,affected,v.severity,titles,
          fix?.version ? "Review "+text(fix.name)+" "+text(fix.version)+(fix.isSemVerMajor?" (major change)":"") :
          fix===true ? "A fix is available. Review the lockfile diff." : "",v.isDirect?"npm · direct":"npm · transitive");
      }
    } else throw Error("Choose SARIF, Trivy JSON or npm audit v2 JSON.");
    return items;
  }
  return {parse};
})();
if (typeof module !== "undefined") module.exports = reports;
