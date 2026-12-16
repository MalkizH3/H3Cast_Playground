#define H3PG_BUILD
#include "receiver.h"
#include <windows.h>
#include <winhttp.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <wchar.h>
// No URL supplied by the replay, proxy, redirects or credentials from the browser.
static int post(const WCHAR *path,const char *body,char *reply,uint32_t cap){
 WCHAR url[100]={0},token[70]={0},headers[200];
 DWORD n=GetEnvironmentVariableW(L"H3PG_ENDPOINT",url,100);
 if(n<26||n>=100||wcsncmp(url,L"http://127.0.0.1:",17)!=0)return -10;
 WCHAR *end=NULL;
 long port=wcstol(url+17,&end,10);
 if(port<1024||port>65535||!end||wcscmp(end,L"/engine/"))return -10;
 n=GetEnvironmentVariableW(L"H3PG_SESSION",token,70);
 if(n!=43||wcsspn(token,L"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-")!=43)return -10;
 swprintf(headers,200,L"Content-Type: application/json\r\nAuthorization: Bearer %ls\r\n",token);
 int ret=-11;HINTERNET h=WinHttpOpen(L"H3PG/0.7",WINHTTP_ACCESS_TYPE_NO_PROXY,NULL,NULL,0),c=NULL,r=NULL;
 if(!h)return ret;
 if(!WinHttpSetTimeouts(h,500,700,1100,1500))goto done;
 c=WinHttpConnect(h,L"127.0.0.1",(INTERNET_PORT)port,0);if(!c)goto done;
 r=WinHttpOpenRequest(c,L"POST",path,NULL,NULL,NULL,WINHTTP_FLAG_REFRESH);if(!r)goto done;
 DWORD never=WINHTTP_OPTION_REDIRECT_POLICY_NEVER,code=0,size=sizeof(code);
 if(!WinHttpSetOption(r,WINHTTP_OPTION_REDIRECT_POLICY,&never,sizeof never))goto done;
 DWORD len=(DWORD)strlen(body);
 if(!WinHttpSendRequest(r,headers,(DWORD)-1,(LPVOID)body,len,len,0)||!WinHttpReceiveResponse(r,NULL))goto done;
 if(!WinHttpQueryHeaders(r,WINHTTP_QUERY_STATUS_CODE|WINHTTP_QUERY_FLAG_NUMBER,NULL,&code,&size,NULL)||code!=200){ret=-12;goto done;}
 DWORD used=0;
 for(;;){
   DWORD got=0;
   if(used+1>=cap){ret=-13;goto done;}
   if(!WinHttpReadData(r,reply+used,cap-1-used,&got))goto done;
   if(!got)break;
   used+=got;
 }
 reply[used]=0;ret=(int)used;
 done:
 if(r)WinHttpCloseHandle(r);if(c)WinHttpCloseHandle(c);WinHttpCloseHandle(h);
 return ret;
}
API int H3PG_Receive(char *json,uint32_t capacity,Position *out,uint32_t outSize){
 if(!json||capacity<16||capacity>2000001||!out||outSize<sizeof(Position))return -1;
 int n=post(L"/engine/poll","{\"protocol\":2,\"offline\":true,\"mode\":\"decode-x86\"}",json,capacity);
 if(n<0)return n;
 return H3PG_Decode(json,n,out,outSize);
}
API int H3PG_ReportDecoded(const Position *p){
 if(!p||p->version!=2||p->count>42||p->active>=p->count||p->ticket[32]||strspn(p->ticket,"0123456789abcdef")!=32)return -1;
 char *req=malloc(131072);
 if(!req)return -1;
 char res[256];
 int n=snprintf(req,256,"{\"protocol\":2,\"offline\":true,\"mode\":\"decode-x86\",\"ticket\":\"%s\",\"projection\":",p->ticket);
 int len=(n>0&&n<256)?H3PG_Projection(p,req+n,131072-n-1):-1;
 int rc=-1;
 if(len>0){
  req[n+len]='}'; req[n+len+1]=0;
  rc=post(L"/engine/decoded",req,res,sizeof(res))>0?1:-12;
 }
 free(req);
 return rc;
}
