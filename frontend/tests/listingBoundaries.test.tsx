// @vitest-environment jsdom
import { act,cleanup,fireEvent,render,screen } from "@testing-library/react";
import { afterEach,it,expect,vi } from "vitest";
import Preview from "@/app/(dashboard)/employer/jobs/[id]/preview/page";
import Listing from "@/app/(dashboard)/jobseeker/browse/[id]/page";
import Resumes from "@/app/(dashboard)/jobseeker/resumes/page";
import {useAuthStore} from "@/features/auth/presentation/store/authStore";
import {useJobseekerApplicationsStore} from "@/features/applications/presentation/store/jobseekerApplicationsStore";
import {useSavedJobsStore} from "@/features/jobs/presentation/store/savedJobsStore";
import {manageSavedResumes} from "@/features/applications/composition/applicationDependencies";
import {duplicateEmployerJob} from "@/features/employer/composition/employerDependencies";
import {jobListingTemplates} from "@/features/employer/infrastructure/http/LaravelJobListingTemplates";
import {dashboardApi} from "./dashboardTestApi";
import type {JobApplication} from "@/features/applications/domain/entities/JobApplication";
const nav=vi.hoisted(()=>({push:vi.fn()}));
vi.mock("next/navigation",()=>({useRouter:()=>nav,useParams:()=>({id:"42"}),useSearchParams:()=>new URLSearchParams(window.location.search)}));
afterEach(()=>{
 cleanup();vi.restoreAllMocks();vi.useRealTimers();
 useJobseekerApplicationsStore.setState(useJobseekerApplicationsStore.getInitialState());
 useAuthStore.setState(useAuthStore.getInitialState());
 useSavedJobsStore.setState(useSavedJobsStore.getInitialState());
});
it.each(["closed","published"])("saves a template and retries a duplicate for a %s job",async status=>{
 dashboardApi({respond(req,body){
  if(req.url.endsWith("/job-listings/42"))Object.assign((body as {data:object}).data,{status,moderationHidden:false,applicationDeadline:"2001-01-02"});
  return body;
 }});
 const save=vi.spyOn(jobListingTemplates,"save").mockRejectedValueOnce(new Error()).mockResolvedValue(undefined);
 const duplicate=vi.spyOn(duplicateEmployerJob,"execute").mockRejectedValueOnce("offline").mockRejectedValueOnce(new Error("Conflict"));
 render(<Preview/>);
 const field=await screen.findByLabelText("Template name");
 const button=screen.getByText("Save or replace template");
 fireEvent.change(field,{target:{value:" "}});fireEvent.click(button);
 expect(save).not.toHaveBeenCalled();
 fireEvent.change(field,{target:{value:" Starter "}});fireEvent.click(button);
 await screen.findByText(/template could not be saved/);
 fireEvent.click(button);await screen.findByText("Job listing template saved.");
 expect(save).toHaveBeenCalledWith(42,"Starter");
 fireEvent.click(screen.getByText("Duplicate as draft"));await screen.findByText(/draft could not be created/);
 fireEvent.click(screen.getByText("Duplicate as draft"));await screen.findByText("Conflict");
 expect(duplicate).toHaveBeenCalledTimes(2);
});
it.each([true,false])("shows candidate history and verification boundaries for an existing application=%s",async existing=>{
 dashboardApi();
 window.history.replaceState(null,"","/jobseeker/browse/42?from=applications&source=search&status=reviewing");
 useAuthStore.setState({user:{id:1,email:"a@example.test",name:"A",role:"jobseeker",emailVerified:false,createdAt:"2026-01-01"}});
 useSavedJobsStore.setState({loadSavedJobs:vi.fn(),savedJobIds:[42,1]});
 useJobseekerApplicationsStore.setState({loadApplicationForJob:vi.fn(),applicationsByJobId:existing?{42:{id:19,status:"submitted",resume:{available:true}} as JobApplication}:{}});
 render(<Listing/>);
 await screen.findByText(existing?"Application on file":"Verify your email to apply");
 expect(screen.getByText(/Back to my applications/).closest("a")?.href).toContain("reviewing");
 if(existing)expect(screen.getByText("Download submitted resume")).toBeTruthy();
});
it("validates PDF uploads and recovers from failed uploads without dropping saved resumes",async()=>{
 const saved={id:3,originalName:"cv.pdf",size:20,createdAt:"2026-02-01"};
 vi.spyOn(manageSavedResumes,"list").mockResolvedValue([]);
 const upload=vi.spyOn(manageSavedResumes,"upload").mockRejectedValueOnce("offline").mockRejectedValueOnce(new Error("Quota")).mockResolvedValue(saved);
 render(<Resumes/>);
 const form=(await screen.findByLabelText("Resume PDF")).closest("form")!;
 fireEvent.submit(form);await screen.findByText("Choose a PDF file.");
 const file=Object.assign(new File(["pdf"],"cv.pdf"),{arrayBuffer:async()=>new ArrayBuffer(3)});
 vi.spyOn(FormData.prototype,"get").mockReturnValue(file);
 for(const label of ["The resume could not be saved.","Quota","Resume saved."]){
  fireEvent.submit(form);await screen.findByText(label);
 }
 expect(upload).toHaveBeenCalledTimes(3);
 expect(screen.getByText("cv.pdf")).toBeTruthy();
});
it("polls pending files and enables downloads only after a clean scan",async()=>{
 vi.useFakeTimers();
 const saved={id:3,originalName:"cv.pdf",size:20,createdAt:"2026-02-01"};
 const list=vi.spyOn(manageSavedResumes,"list").mockResolvedValueOnce([{...saved,scanStatus:"pending"}]).mockResolvedValue([{...saved,scanStatus:"clean"}]);
 await act(async()=>{render(<Resumes/>);});
 expect(screen.queryByText("Download")).toBeNull();
 await act(async()=>{await vi.advanceTimersByTimeAsync(10000);});
 expect(list).toHaveBeenCalledTimes(2);expect(screen.getByText("Download")).toBeTruthy();
});
