#ifndef H3PG_H
#define H3PG_H
#include <stdint.h>
#ifdef H3PG_BUILD
#define API __declspec(dllexport)
#else
#define API __declspec(dllimport)
#endif
#ifdef __cplusplus
extern "C" {
#endif
typedef struct { int32_t id, rounds, level; } Buff;
typedef struct {
 int32_t side,slot,stack,hex,creature,alive,maxHP,lostHP,attack,defense,speed,shots,retaliations;
 int32_t left,waiting,done,defending,twoHex,flying,spellCount;
 Buff spells[32];
} Unit;
typedef struct { int32_t id,extra; } Pair;
typedef struct {
 int32_t id,attack,defense,power,knowledge,mana,casted;
 int32_t equipped,stored,skills,known,bonus;
 Pair artifacts[32],backpack[128],secondary[32];
 int32_t learned[256],granted[256];
} Hero;
typedef struct {
 uint32_t version,seq,index,round,side,count,active;
 int32_t tactics,waitPhase;
 char ticket[33],battle[128];
 Hero hero[2];
 Unit units[42];
} Position;
/* x86 cdecl. No retained pointers. Decode only unmodified envelopes from the local starter.
   Return 1: complete, 0: empty queue, negative: reject. Ignore output on rejection. */
API int H3PG_Decode(const char *json,uint32_t length,Position *out,uint32_t capacity);
/* Native transport for an offline host. No game calls, no background thread.
   Call outside the render loop; network reads may block. The caller owns the JSON buffer.
   Returns 1 on receipt, 0 on empty queue, -1..-9 invalid packet, -10..-19 transport error. */
API int H3PG_Receive(char *json,uint32_t capacity,Position *out,uint32_t outSize);
API int H3PG_ReportDecoded(const Position *p);
API int H3PG_Projection(const Position *p, char *out, uint32_t capacity);
#ifdef __cplusplus
}
#endif
#endif

