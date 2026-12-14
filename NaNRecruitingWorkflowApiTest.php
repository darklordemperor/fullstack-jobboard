
test('rubric templates are workspace private and only current scores count after edits',function(){
    $a=JobApplication::factory()->create();
    $i=Interview::factory()->for($a)->create(['status'=>InterviewStatus::Completed]);
    $path="/api/v1/employer/interviews/{$i->id}/scorecard";
    Sanctum::actingAs($a->jobListing->employer);
    $this->postJson($path.'/rubric',['criteria'=>['Clarity','Accuracy']])->assertOk();
    $v=$this->getJson($path)->assertJsonPath('data.templates.0.criteria.0','Clarity')->json('data.version');
    foreach([2,2,4] as $score){
        $this->postJson($path,['version'=>$v,'answers'=>[['score'=>$score,'reason'=>'Explanation'],['score'=>5,'reason'=>'Correct']]])->assertOk();
    }
    $this->getJson($path)->assertJsonPath('data.average',4.5)->assertJsonCount(1,'data.cards.0.revisions')->assertJsonPath('data.cards.0.revisions.0.answers.0.score',2);
    $this->postJson($path.'/rubric',['criteria'=>['Teamwork']])->assertOk();
    $this->getJson($path)->assertJsonPath('data.average',null);
    Sanctum::actingAs(User::factory()->create(['role'=>'employer']));
    $this->getJson($path)->assertNotFound();
});
