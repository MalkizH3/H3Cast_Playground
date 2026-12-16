#include "receiver.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <windows.h>
static char packet[2000001];
static Position pos;
int main(int argc,char **argv){
 if(sizeof(void*)!=4)return 10;
 int dump=argc==2&&strcmp(argv[1],"--dump")==0;
 if(dump||(argc==2&&strcmp(argv[1],"--test")==0)){
  int i=0,errors=0;
  while(fgets(packet,sizeof packet,stdin)){
   int rc=H3PG_Decode(packet,(uint32_t)strlen(packet),&pos,sizeof pos);i++;
   if(rc!=1){if(errors<10)fprintf(stderr,"row %d: %d\n",i,rc);errors++;}
   else if(dump){
    if(H3PG_Projection(&pos,packet,sizeof packet)<0)return 5;
    puts(packet);
   }
   else {
    Unit *u=pos.units+pos.active;
    printf("%u %u %u %d %d %d %d %d %d\n",pos.seq,pos.round,pos.count,u->side,u->slot,u->stack,u->hex,u->alive,u->maxHP-u->lostHP);
   }
  }
  fprintf(stderr,"rows %d rejected %d\n",i,errors);return errors||!i;
 }
 if(argc!=1)return 2;
 int misses=0;
 while(misses<6){
  int rc=H3PG_Receive(packet,sizeof packet,&pos,sizeof pos);
  if(rc==1)rc=H3PG_ReportDecoded(&pos);
  if(rc==-10)return 3;
  misses=rc<=-10?misses+1:0;
  SecureZeroMemory(packet,sizeof packet);SecureZeroMemory(&pos,sizeof pos);
  Sleep(400);
 }
 return 0;
}
