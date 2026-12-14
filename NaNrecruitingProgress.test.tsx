
it("reuses an earlier rubric without copying reviewer scores",async()=>{
  dashboardApi({respond:()=>({data:{version:3,criteria:["Current"],average:4.5,templates:[{id:1,title:"Design",criteria:["UX","Research"]}],
    cards:[{version:3,author:"A",criteria:["Current"],answers:[{score:5,reason:"Good"}],revisions:[{at:"2026-01-01",answers:[{score:2,reason:"Original feedback"}]}]}]}})});
  render(<InterviewScorecard interviewId={18}/>);
  await screen.findByText(/4.5\/5/);
  fireEvent.change(screen.getByLabelText("Reuse criteria"),{target:{value:"1"}});
  expect((screen.getByLabelText(/Assessment criteria/) as HTMLTextAreaElement).value).toBe("UX\nResearch");
  expect(screen.getByText(/Original feedback/)).toBeTruthy();
});
