"""A fixed, understated matte finish shared by all locations, with no flickering grain."""
from functools import lru_cache
import numpy as np
from PIL import Image

def material(im,seed=731):
    a=np.asarray(im).astype(np.float32);h,w=a.shape[:2]
    yy,xx=np.mgrid[:h,:w]
    shade=.018+.035*(abs(xx/w-.5)/.5)**1.8+.03*np.maximum(0,(yy/h-.65)/.35)
    grain=np.random.default_rng(seed).normal(0,.65,(h,w,1))
    a=(a+grain)*(1-shade[:,:,None])+np.array([45,45,40])*shade[:,:,None]
    return Image.fromarray(np.clip(a,0,255).astype('uint8'))
