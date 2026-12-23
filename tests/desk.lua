package.path=arg[1]..'/?.lua;'..arg[2]..'/?.lua;'..package.path
local read=vim.fn.filereadable;vim.fn.filereadable=function(p) if p:find('capture.py',1,true) then return 1 end return read(p) end
local H=require('moonhub')
local D=require('moondesk')
local E=require('moonextras')
local count=0
E.label=function() return nil end
E.draft=function(c) return c.test end
H.ui={focus=function()end,log=function(c,k,t)c.result=t end}
H.start=function(c,p,_,_,display)
 assert(p:match('JSON') and display:match('^/save'))
 c.send_after()
 table.insert(c.messages,{kind='user',text=display})
 table.insert(c.messages,{kind='answer',text='{"topic":"某个问题","decision":"用小规模实验验证假设"}'})
end
for i,engine in ipairs({'codex','agy','codex'}) do
 local c={id='abc',test=i==1 and '沉淀一下' or '/save 验证',input=vim.api.nvim_create_buf(false,true),messages={{kind='answer',text='previous'}},session={side={},pending={},engine=engine}}
 c.session.main=c
 vim.system=function(args,options,cb)
  assert(args[4]=='desk-'..engine and vim.json.decode(options.stdin).topic=='某个问题')
  count=count+1;cb({stdout='{"state":"ready","title":"某个问题"}'})
 end
 D.submit(c)
 assert(c.moon_saving)
 if i==3 then c.stopped=true end
 assert(vim.wait(1800,function()return not c.moon_saving end))
 assert(c.result:find(i==3 and '中断' or '待确认'),c.result)
end
assert(count==2);print('Moon Desk /save routing passed for both engines + stop')
