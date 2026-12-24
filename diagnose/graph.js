'use strict';
// Proposed teaching dependencies between the 36 public bridge examples.
// These links need subject-teacher review before being treated as a validated prerequisite graph.
const proposed={
  M08:['M04'],M09:['M08'],
  P02:['P01'],P05:['P02'],P06:['P02'],P07:['P01','P02'],P08:['P04'],P09:['P01'],
  C04:['C02'],C05:['C01'],C06:['C01'],C07:['C03'],C08:['C02'],C09:['C02','C04'],
  E03:['E01'],E05:['E01','E04'],E06:['E02'],E07:['E03','E04'],E08:['E05'],E09:['E02','E07','E08']
};
window.NCUK_GRAPH={
  concepts:rows.map(r=>({id:r[0],subject:r[1],subjects:[r[1]],title_zh:r[2],title_en:'',aliases:[],definition:r[7],module:r[6],prerequisite_ids:proposed[r[0]]||[]})),
  cards:rows.map(r=>({id:'TASK-'+r[0],concept_ids:[r[0]],data:{diagnostic_task:r[8]}}))
};
