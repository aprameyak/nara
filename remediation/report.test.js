const test = require("node:test");
const assert = require("node:assert/strict");
const {parse} = require("./report");

test("keeps supplied SARIF text and ignores cleared results",()=>{
  const [f,...rest]=parse({runs:[{results:[{ruleId:"D1",level:"error",message:{text:"<script>"}},{baselineState:"absent"}]}]});
  assert.equal(f.summary,"<script>");
  assert.equal(f.severity,"high");
  assert.equal(rest.length,0);
});
test("shows dependency fixes and failed configuration checks",()=>{
  const rows=parse({Results:[{Vulnerabilities:[{PkgName:"fixture",FixedVersion:"2"}],Misconfigurations:[{Status:"PASS"},{Status:"FAIL",Resolution:"Review policy"}]}]});
  assert.equal(rows.length,2);
  assert.match(rows[0].fix,/2$/);
  assert.equal(rows[1].fix,"Review policy");
});
test("identifies transitive dependency reports",()=>{
  const [f]=parse({auditReportVersion:2,vulnerabilities:{fixture:{via:["child"],isDirect:false,severity:"moderate"}}});
  assert.equal(f.summary,"Via child");
  assert.equal(f.source,"npm · transitive");
  assert.equal(f.severity,"medium");
});
test("rejects unsupported formats",()=>assert.throws(()=>parse({})));
