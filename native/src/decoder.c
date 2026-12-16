#define H3PG_BUILD
#include "receiver.h"
#define JSMN_STATIC
#define JSMN_PARENT_LINKS
#define JSMN_STRICT
#include "jsmn.h"
#include <stdlib.h>
#include <string.h>
#include <limits.h>
typedef struct {const char *s;jsmntok_t *t;int n,err;} Doc;
static int skip(Doc *d,int i){
 if(i<0||i>=d->n)return d->n;
 int e=d->t[i++].end;
 while(i<d->n&&d->t[i].start<e)i++;
 return i;
}
static int same(Doc *d,int i,const char *s){
 if(i<0||i>=d->n)return 0;
 int n=d->t[i].end-d->t[i].start;
 return n==(int)strlen(s)&&!memcmp(d->s+d->t[i].start,s,n);
}
static int get(Doc *d,int o,const char *name){
 if(o<0||o>=d->n||d->t[o].type!=JSMN_OBJECT)return -1;
 for(int k=o+1;k+1<d->n&&d->t[k].start<d->t[o].end;k=skip(d,k+1)){
  if(d->t[k].type!=JSMN_STRING||d->t[k].size!=1){d->err=1;return -1;}
  if(same(d,k,name))return k+1;
 }
 return -1;
}
static int integer(Doc *d,int i,int min,int max,int def){
 if(i<0||(d->t[i].type==JSMN_PRIMITIVE&&same(d,i,"null"))){if(def==INT_MIN)d->err=1;return def;}
 const jsmntok_t *t=d->t+i;
 int v=0,start=t->start;
 if(t->type!=JSMN_PRIMITIVE||t->end-start>9||t->end<=start){d->err=1;return 0;}
 int neg=d->s[start]=='-';start+=neg;if(start>=t->end)d->err=1;
 for(int j=start;j<t->end;j++){
  int x=d->s[j]-'0';if(x<0||x>9){d->err=1;return 0;}v=v*10+x;
 }
 if(neg)v=-v;
 if(v<min||v>max){d->err=1;return 0;}
 return v;
}
static int num(Doc *d,int obj,const char *k,int min,int max,int def){
 return integer(d,get(d,obj,k),min,max,def);
}
#define N(o,k,limit) num(d,o,k,0,limit,INT_MIN)
static int flag(Doc *d,int obj,const char *k){
 int i=get(d,obj,k);if(i<0||(d->t[i].type==JSMN_PRIMITIVE&&same(d,i,"null")))return -1;
 if(d->t[i].type==JSMN_PRIMITIVE){
  if(same(d,i,"true"))return 1;
  if(same(d,i,"false"))return 0;
 }
 d->err=1;return -1;
}
static int textfield(Doc *d,int obj,const char *k,char *out,int cap){
 int i=get(d,obj,k);if(i<0||d->t[i].type!=JSMN_STRING)return 0;
 int n=d->t[i].end-d->t[i].start;
 if(n<=0||n>=cap)return 0;
 memcpy(out,d->s+d->t[i].start,n);out[n]=0;
 return n;
}
static int read_unit(Doc *d,int o,Unit *u){
 u->side=N(o,"side",1);u->slot=N(o,"slot",20);u->stack=N(o,"stack",41);
 u->hex=num(d,o,"hex",-1,186,INT_MIN);u->creature=N(o,"creature",65535);
 u->alive=N(o,"alive",10000000);u->maxHP=N(o,"maxHp",10000000);u->lostHP=N(o,"healthLost",10000000);
 u->attack=N(o,"attack",65535);u->defense=N(o,"defense",65535);u->speed=N(o,"speed",65535);
 u->shots=num(d,o,"shots",-1,999999,-1);u->retaliations=num(d,o,"retaliations",-1,999999,-1);
 int facing=get(d,o,"facing");
 u->left=same(d,facing,"left")?1:same(d,facing,"right")?0:-1;
 int tr=get(d,o,"traits");
 u->waiting=flag(d,tr,"waiting");u->done=flag(d,tr,"done");u->defending=flag(d,tr,"defending");
 u->twoHex=flag(d,tr,"doubleWide");u->flying=flag(d,tr,"flyer");
 int a=get(d,o,"spells");u->spellCount=-1;
 if(a>=0&&!same(d,a,"null")){
  if(d->t[a].type!=JSMN_ARRAY||d->t[a].size>32)return 0;
  u->spellCount=d->t[a].size;
  for(int j=0,v=a+1;j<u->spellCount;j++,v=skip(d,v)){
   u->spells[j]=(Buff){N(v,"spell",65535),num(d,v,"rounds",-1,65535,-1),num(d,v,"level",0,255,-1)};
  }
 }
 return !d->err&&(!u->alive||(u->hex>=0&&u->maxHP>u->lostHP));
}
/* A missing list is distinct from an empty list. Keep empty equipment slots. */
static int list(Doc *d,int hero,const char *name,int cap,Pair *pairs,int32_t *ids,int skills){
 int a=get(d,hero,name);
 if(a<0||(d->t[a].type==JSMN_PRIMITIVE&&same(d,a,"null")))return -1;
 if(d->t[a].type!=JSMN_ARRAY||d->t[a].size>cap){d->err=1;return -1;}
 for(int j=0,v=a+1;j<d->t[a].size;j++,v=skip(d,v)){
  if(ids) ids[j]=integer(d,v,0,65535,INT_MIN);
  else if(!skills&&d->t[v].type==JSMN_PRIMITIVE&&same(d,v,"null"))pairs[j]=(Pair){-1,-1};
  else if(skills)pairs[j]=(Pair){N(v,"skill",65535),N(v,"level",255)};
  else pairs[j]=(Pair){N(v,"artifact",65535),num(d,v,"spell",-1,65535,-1)};
  if(d->err)return -1;
 }
 return d->t[a].size;
}
static int decode(Doc *d,Position *out){
 if(d->n<1||d->t[0].type!=JSMN_OBJECT||skip(d,0)!=d->n)return -1;
 if(!d->t[0].size)return 0;
 int q=get(d,0,"frame"),st=get(d,q,"state"),a=get(d,q,"actor"),initial=get(d,q,"initial"),arr=get(d,st,"stacks");
 if(q<0||st<0||a<0||initial<0||arr<0||d->t[arr].type!=JSMN_ARRAY||d->t[arr].size<2||d->t[arr].size>42)return -2;
 if(textfield(d,0,"ticket",out->ticket,33)!=32||strspn(out->ticket,"0123456789abcdef")!=32||!textfield(d,q,"id",out->battle,128))return -2;
 out->version=N(q,"version",2);out->seq=N(q,"seq",999999999);out->index=N(q,"index",999999999);
 out->round=N(st,"round",1000000);out->side=N(q,"side",1);
 out->tactics=flag(d,st,"tacticsPhase");out->waitPhase=flag(d,st,"waitPhase");
 if(out->version!=2||d->err||flag(d,q,"ended")!=0)return -3;
 for(int j=0;j<2;j++){
  const char *k=j?"defender":"attacker";
  int init=get(d,initial,k),s=get(d,get(d,st,"sides"),k),h=get(d,s,"hero"),p=get(d,h,"primarySkills");
  if(j==out->side){int owner=get(d,init,"owner");if(owner<0||same(d,owner,"null"))return -4;}
  out->hero[j]=(Hero){num(d,init,"heroId",-1,65535,-1),num(d,p,"attack",0,999,-1),num(d,p,"defence",0,999,-1),num(d,p,"spellPower",0,999,-1),num(d,p,"knowledge",0,999,-1),num(d,h,"mana",0,999999,-1),flag(d,s,"casted")};
  Hero *hero=&out->hero[j];
  int info=get(d,get(d,q,"heroes"),k);
  if(info>=0&&!same(d,info,"null")){
   if(d->t[info].type!=JSMN_OBJECT||hero->id<0||num(d,info,"id",0,65535,hero->id)!=hero->id)return -4;
  }
  hero->equipped=list(d,info,"artifacts",32,hero->artifacts,NULL,0);
  hero->stored=list(d,info,"backpack",128,hero->backpack,NULL,0);
  hero->skills=list(d,info,"secondarySkills",32,hero->secondary,NULL,1);
  hero->known=list(d,info,"spellsKnown",256,NULL,hero->learned,0);
  hero->bonus=list(d,info,"spellsFromArtifacts",256,NULL,hero->granted,0);
  if(d->err)return -4;
 }
 out->count=d->t[arr].size;
 int live=0,found=0;uint64_t ids=0,slots=0;Unit ref={0};
 if(!read_unit(d,a,&ref)||ref.side!=out->side)return -5;
 for(int j=0,v=arr+1;j<(int)out->count;j++,v=skip(d,v)){
  Unit *u=out->units+j;
  if(!read_unit(d,v,u))return -6;
  uint64_t id=1ULL<<u->stack,slot=1ULL<<(21*u->side+u->slot);
  if(ids&id||slots&slot)return -7;
  ids|=id;slots|=slot;
  if(u->alive){
   live|=1<<u->side;
   if(!memcmp(&ref,u,sizeof(Unit))){out->active=j;found++;}
  }
 }
 return !d->err&&found==1&&live==3?1:-8;
}
API int H3PG_Decode(const char *json,uint32_t length,Position *out,uint32_t capacity){
 if(!json||!out||capacity<sizeof(Position)||length<2||length>2000000||memchr(json,0,length))return -1;
 memset(out,0,sizeof *out);
 jsmn_parser parser;jsmn_init(&parser);
 int count=jsmn_parse(&parser,json,length,NULL,0);if(count<1||count>120000)return -1;
 jsmntok_t *tokens=calloc(count,sizeof *tokens);if(!tokens)return -1;
 jsmn_init(&parser);int n=jsmn_parse(&parser,json,length,tokens,count);
 Doc d={json,tokens,n,0};int r=n==count?decode(&d,out):-1;
 free(tokens);return r;
}
